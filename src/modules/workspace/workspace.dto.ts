import { z } from 'zod'
import { WORKSPACE_STATUS_ENUM } from '../../db/schema.js'

export const WorkspaceStatusEnum = z.enum(WORKSPACE_STATUS_ENUM)

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  path: z.string(),
  status: WorkspaceStatusEnum,
  childId: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const CreateWorkspaceSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  childId: z.string().min(1, 'Child ID is required'),
})

export type WorkspaceDto = z.infer<typeof WorkspaceSchema>
export type CreateWorkspaceDto = z.infer<typeof CreateWorkspaceSchema>