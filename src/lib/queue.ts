import { Queue, Worker, type Processor, type QueueOptions, type WorkerOptions } from 'bullmq'
import { redis } from './redis.js'

export const defaultQueueConfig: QueueOptions = {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: true,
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