
import { z } from 'zod'
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { type JobStatus } from '../../lib/queue.js'
import { AgentCreateProjectWithTasksSchema } from '../project/project.dto.js'

export const AgentProjectCreateSchema = AgentCreateProjectWithTasksSchema.extend({
  workspaceId: z.string().min(1, '工作区ID不能为空'),
})

export interface AddAgentChatParams {
  id?: string;
  workspaceId: string;
  userId: string;
  query: string;
}

export const AgentChatRequestSchema = z.object({
  query: z.string(),
  workspaceId: z.string(),
  id: z.string().optional(),
})

export const AgentChatResponseSchema = z.object({
  id: z.string(),
  jobId: z.string().optional(),
  sessionId: z.string().nullable().optional(),
})

/**
 * 消息类型定义
 * 用于 agent 与前端之间的通信
 */
export enum MessageType {
  INIT = 'INIT',
  MESSAGE_UPDATE = 'MESSAGE_UPDATE',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}

export interface Message {
  type: MessageType;
  id: string;  // 数据库内部 ID
  sessionId: string | null;  // Claude 的 sessionId
  status?: JobStatus;  // 使用统一的 JobStatus
  progress?: number;
  messages?: SDKMessage[];  // 最新消息列表
  title?: string;
  createdAt?: Date;
  timestamp?: Date;
  error?: string;  // 错误信息，用于 failed 状态
}

export type AgentChatRequest = z.infer<typeof AgentChatRequestSchema>
