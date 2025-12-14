import type { Job } from 'bullmq'
import { join } from 'path';
import { eq } from 'drizzle-orm'
import { createWorker, createQueue, JOB_STATUS} from '../../lib/queue.js'
import { db } from '../../db/client.js'
import { AgentSession, Workspace } from '../../db/schema.js'
import { query } from '@anthropic-ai/claude-agent-sdk';
import type { HookInput, HookJSONOutput, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { getWorkspaceBaseDir } from '../../lib/workspace-config.js'
import { redis } from '../../lib/redis.js';
import { type Message, MessageType } from './agent.dto.js'
import { type BashInput } from '../../lib/agent-sdk.js'

export const AGENT_QUEUE_NAME = 'agent-queue'

export interface AgentJobData { 
  id: string 
  sessionId: string | undefined 
  query: string
  workspaceId: string
  userId: string
}

export const agentQueue = createQueue<AgentJobData>(AGENT_QUEUE_NAME)


async function checkBashCommand(
  input_data: HookInput,
): Promise<HookJSONOutput> {

  if (input_data.hook_event_name === 'PreToolUse') {
    const bashinput = input_data.tool_input as BashInput
    const command = bashinput.command;

    // 只允许 srt 命令
    if (!command.startsWith('srt')) {
      return {
        reason: "Only srt commands are allowed",
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: "Security policy: only srt commands permitted"
        }
      };
    }
  }

  // 允许 srt 命令
  return {};
}

// 公共方法：更新会话消息
async function updateSessionMessages(
  where: { id: string } | { sessionId: string },
  newMessage: SDKMessage,
  additionalData?: Record<string, unknown>
) {
  const whereClause = 'id' in where 
    ? eq(AgentSession.id, where.id) 
    : eq(AgentSession.sessionId, where.sessionId)

  const currentSession = await db.query.AgentSession.findFirst({
    where: whereClause,
    columns: { messages: true, id: true, sessionId: true }
  })

  if (!currentSession) return null

  const messagesStr = typeof currentSession.messages === 'string'
    ? currentSession.messages
    : '[]'
  const currentMessages = JSON.parse(messagesStr) as SDKMessage[]
  const updatedMessages = [...currentMessages, newMessage]

  await db.update(AgentSession)
    .set({
      messages: JSON.stringify(updatedMessages),
      ...additionalData,
      updatedAt: new Date()
    })
    .where(whereClause)

  return { currentSession, updatedMessages }
}

// Worker 处理函数
export async function processAgentTask(job: Job<AgentJobData>) {
  const { id, sessionId, query: queryText, workspaceId } = job.data;

  console.log(`🚀 Starting job ${job.id} for session ${id}`);
  const channelName = `query-stream:${id}`;

  try {
    // 1. 更新任务状态为运行中（先清理可能已有相同 bullJobId 的 session，防止唯一约束冲突）
    if (job.id) {
      db.transaction((tx) => {
        tx.update(AgentSession).set({ bullJobId: null }).where(eq(AgentSession.bullJobId, job.id!)).run()
        tx.update(AgentSession).set({
          bullJobId: job.id,
          updatedAt: new Date(),
        }).where(eq(AgentSession.id, id)).run()
      })
    }

    // 2. 获取工作区路径
    const workspace = await db.query.Workspace.findFirst({
      where: eq(Workspace.id, workspaceId),
      columns: { path: true }
    })

    if (!workspace) {
      throw new Error(`Workspace ${workspaceId} not found`);
    }

    const cwd = join(getWorkspaceBaseDir(), workspace.path);

    // 3. 执行查询
    const queryStream = query({
      prompt: queryText,
      options: {
        maxTurns: 30,
        permissionMode: 'bypassPermissions',
        settingSources: ['project'],
        hooks: {
          PreToolUse: [
            { matcher: "Bash", hooks: [checkBashCommand] }
          ]
        },
        resume: sessionId,
        cwd,
        systemPrompt: {
          type: "preset",
          preset: "claude_code",
          append: `
           - 始终在workspace目录下操作，使用中文回复。
           - 对于workspace以外的文件路径，拒绝访问并说明原因。
           - 如果需要创建文件，请确保文件路径在workspace目录下。
           - 如果需要运行命令，请确保命令不会破坏系统环境。
           - 若需要安装node依赖，请使用pnpm进行安装。
           - [important] 你处在一个受限环境中，无法直接使用任何bash指令，只能使用srt命令与外界交互。
              Usage: srt [options] <command...>
                      
              Run commands in a sandbox with network and filesystem restrictions
                      
              Arguments:
                command                command to run in the sandbox
                      
              Options:
                -V, --version          output the version number
                -d, --debug            enable debug logging
                -s, --settings <path>  path to config file (default: ~/.srt-settings.json)
                -h, --help             display help for command
           `
        },
      }
    });

    // 4. 注册查询实例到 SubscriptionManager
    // subscriptionManager.registerQuery(id, queryStream);
    let realSessionId = sessionId;

    // 5. 处理消息流
    for await (const message of queryStream) {
      // 检查是否被中断
      // if (!subscriptionManager.hasActiveQuery(id)) {
      //   console.log(`⚠️ Query interrupted for session ${id}, breaking out of message loop`);
      //   break;
      // }
      console.log(message);
      // 更新任务进度
      await job.updateProgress(50);

      if (message.type === 'system' && message.subtype === 'init') {
        const sessionId = message.session_id;

        await updateSessionMessages(
          { id: job.data.id },
          message,
          { sessionId: message.session_id }
        );

        const userMessage: SDKUserMessage = {
          type: "user",
          message: {
            role: "user",
            content: queryText,
          },
          session_id: sessionId,
          parent_tool_use_id: null,
        };

        realSessionId = sessionId;

        const result = await updateSessionMessages(
          { id: job.data.id },
          userMessage,
          { sessionId: message.session_id }
        );

        if (result) {
          const payload = JSON.stringify({
            type: MessageType.MESSAGE_UPDATE,
            id: job.data.id,
            sessionId: result.currentSession.sessionId,
            messages: result.updatedMessages,
            status: JOB_STATUS.RUNNING,
            timestamp: new Date()
          } as Message);
          await redis.publish(channelName, payload);
        }
      }

      if (message.type === 'user') {
        const result = await updateSessionMessages(
          { sessionId: message.session_id },
          message
        );

        if (result) {
          const payload = JSON.stringify({
            type: MessageType.MESSAGE_UPDATE,
            id: job.data.id,
            sessionId: message.session_id,
            messages: result.updatedMessages,
            status: JOB_STATUS.RUNNING,
            timestamp: new Date()
          } as Message);
          await redis.publish(channelName, payload);
        }
      }

      if (message.type === "assistant") {
        const result = await updateSessionMessages(
          { sessionId: message.session_id },
          message
        );

        if (result) {
          const payload = JSON.stringify({
            type: MessageType.MESSAGE_UPDATE,
            id: job.data.id,
            sessionId: message.session_id,
            messages: result.updatedMessages,
            status: JOB_STATUS.RUNNING,
            timestamp: new Date()
          } as Message);
          await redis.publish(channelName, payload);
        }
      }

      if (message.type === "result") {
        const result = await updateSessionMessages(
          { sessionId: message.session_id },
          message
        );

        if (result) {
          const payload = JSON.stringify({
            type: MessageType.MESSAGE_UPDATE,
            id: job.data.id,
            sessionId: message.session_id,
            messages: result.updatedMessages,
            status: message.subtype === 'success' ? JOB_STATUS.COMPLETED : JOB_STATUS.FAILED,
            timestamp: new Date()
          } as Message);
          await redis.publish(channelName, payload);
        }
      }
    }

    // 返回结果
    return {
      success: true,
      id,
      sessionId: realSessionId
    };

  } catch (error) {
    console.error('❌ Error processing agent task:', error);
    // 推送失败状态
    const payload = JSON.stringify({
      type: MessageType.FAILED,
      id,
      sessionId: null,
      messages: [],
      status: JOB_STATUS.FAILED,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date()
    } as Message);
    await redis.publish(channelName, payload);
    // 更新错误信息到数据库
    await db.update(AgentSession).set({
      updatedAt: new Date()
    }).where(eq(AgentSession.id, id))
    throw error; // 别忘了让 BullMQ 也知道任务失败了
  } finally {
    await redis.unlink(channelName);
  }
}


export const agentWorker = createWorker<AgentJobData>(AGENT_QUEUE_NAME, processAgentTask)