import { Queue, Worker, type Processor, type QueueOptions, type WorkerOptions } from 'bullmq'
import { redis } from './redis.js'
/**
 * 统一的任务状态定义
 * 整个项目只使用这4种状态，不直接暴露BullMQ的内部状态
 */
export type JobStatus = 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED'

// 状态常量，避免手误
export const JOB_STATUS = {
  IDLE: 'IDLE',
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED'
} as const

// 辅助函数：检查状态
export const JobStatusHelper = {
  isRunning: (status: JobStatus): boolean => status === 'RUNNING',
  isCompleted: (status: JobStatus): boolean => status === 'COMPLETED',
  isFailed: (status: JobStatus): boolean => status === 'FAILED',
  isFinished: (status: JobStatus): boolean =>
    status === 'COMPLETED' || status === 'FAILED',
  canStart: (status: JobStatus): boolean => status === 'IDLE'
} as const

export const defaultQueueConfig: QueueOptions = {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 1000,
    removeOnFail: 100, // Keep last 100 failed jobs
  },
}

export const defaultWorkerConfig: WorkerOptions = {
  connection: redis,
  concurrency: 5,
}

export function createQueue<T>(name: string, options?: QueueOptions) {
  return new Queue<T>(name, { ...defaultQueueConfig, ...options })
}

export function createWorker<T>(name: string, processor: Processor<T>, options?: WorkerOptions) {
  return new Worker<T>(name, processor, { ...defaultWorkerConfig, ...options })
}