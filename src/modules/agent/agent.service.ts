import { eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { createId } from '@paralleldrive/cuid2'
import { AgentSession } from '../../db/schema.js'
import { agentQueue } from './agent.worker.js'
import { type AddAgentChatParams } from './agent.dto.js'
import { redis } from '../../lib/redis.js'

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
  }
}