import { eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { createId } from '@paralleldrive/cuid2'
import { AgentSession, Project, Task, Workspace } from '../../db/schema.js'
import { agentQueue } from './agent.worker.js'
import { type AddAgentChatParams } from './agent.dto.js'
import { redis } from '../../lib/redis.js'
import { projectService } from '../project/project.service.js'
import type { CreateProjectWithTasksDto } from '../project/project.dto.js'

export const agentService = {
  async createAgentChatJob({
    id,
    workspaceId,
    userId,
    query,
  }: AddAgentChatParams) {
    let session;
    let mutableId = id;

    if (mutableId) {
      session = await db.query.AgentSession.findFirst({
        where: eq(AgentSession.id, mutableId),
      });
      if (session && session.bullJobId) {
        const job = await agentQueue.getJob(session.bullJobId);
        if (job) {
          const state = await job.getState();
          if (state === 'active' || state === 'waiting') {
            throw new Error('Session already has a running task');
          }
        }
      }
    } else {
      const newId = createId();
      await db.insert(AgentSession).values({
        id: newId,
        sessionId: undefined,
        workspaceId,
        userId,
        title: query.slice(0, 50),
        messages: [],
      });
      session = await db.query.AgentSession.findFirst({
        where: eq(AgentSession.id, newId),
      })
      mutableId = newId;
    }

    const job = await agentQueue.add(
      'execute-query',
      { id: mutableId, sessionId: session?.sessionId ?? undefined, query, workspaceId, userId: userId },
      { attempts: 3, backoff: { type: 'exponential', delay: 2000 } }
    );

    // 将 bullJobId 分配给当前 session 前，先清理数据库中可能已有相同 bullJobId 的记录，避免唯一约束冲突
    db.transaction((tx) => {
      tx.update(AgentSession).set({
        bullJobId: null
      }).where(eq(AgentSession.bullJobId, job.id!)).run()

      tx.update(AgentSession).set({
        bullJobId: job.id
      }).where(eq(AgentSession.id, mutableId)).run()
    })

    return { id: mutableId, jobId: job.id, sessionId: session?.sessionId };
  },
  async subscribeChat(id: string, onMessage: (data: any) => void) {
    const sub = redis.duplicate()
    const channel = `query-stream:${id}`

    await sub.subscribe(channel)

    sub.on('message', (chan, msg) => {
      if (chan === channel) {
        try {
          const data = JSON.parse(msg)
          onMessage(data)
        } catch (e) {
          console.error('Failed to parse message', e)
        }
      }
    })

    return async () => {
      await sub.unsubscribe(channel)
      sub.disconnect()
    }
  },
  async createProjectWithTasks(workspaceId: string, payload: CreateProjectWithTasksDto) {
    const workspace = await db.query.Workspace.findFirst({
      where: eq(Workspace.id, workspaceId),
    })

    if (!workspace) {
      throw new Error('工作区未找到')
    }

    const projectId = createId()
    const tasks = payload.tasks ?? []

    db.transaction((tx) => {
      tx.insert(Project).values({
        id: projectId,
        workspaceId,
        title: payload.title,
        description: payload.description,
        category: payload.category,
        startDate: payload.startDate,
        endDate: payload.endDate ?? null,
      }).run()

      tasks.forEach((task, index) => {
        const id = createId()

        tx.insert(Task).values({
          id,
          projectId,
          title: task.title,
          description: task.description,
          points: task.points ?? 0,
          scheduledDate: task.scheduledDate ?? null,
          repeatRule: task.repeatRule ?? undefined,
          sortOrder: index,
          status: 'IN_PROGRESS',
          nextTaskId: null,
          deletedAt: null,
        }).run()
      })
    })

    return projectService.findById(projectId)
  }
}
