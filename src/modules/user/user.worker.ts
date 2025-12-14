import type { Job } from 'bullmq'
import { createWorker, createQueue } from '../../lib/queue.js'

export const USER_QUEUE_NAME = 'user-queue'

export interface UserJobData {
  userId: string
  action: 'WELCOME_EMAIL' | 'DELETE_DATA'
}

export const userQueue = createQueue<UserJobData>(USER_QUEUE_NAME)

export const userWorker = createWorker<UserJobData>(USER_QUEUE_NAME, async (job: Job<UserJobData>) => {
  console.log(`Processing job ${job.id} for user ${job.data.userId}: ${job.data.action}`)
  
  switch (job.data.action) {
    case 'WELCOME_EMAIL':
      // Simulate sending email
      await new Promise(resolve => setTimeout(resolve, 1000))
      console.log(`Welcome email sent to user ${job.data.userId}`)
      break
      
    case 'DELETE_DATA':
      console.log(`Deleting data for user ${job.data.userId}`)
      break
  }
})