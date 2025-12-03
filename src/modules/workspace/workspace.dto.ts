import { z } from 'zod'
import { WORKSPACE_STATUS_ENUM, getEnumValues } from '../../db/schema.js'
import { ProjectWithTasksSchema } from '../project/project.dto.js'

export const WorkspaceStatusEnum = z.enum(getEnumValues(WORKSPACE_STATUS_ENUM))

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

export const WorkspaceWithProjectsSchema = WorkspaceSchema.extend({
  projects: z.array(ProjectWithTasksSchema).default([]),
})

export const CreateWorkspaceSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  description: z.string().optional(),
  childId: z.string().min(1, '孩子ID不能为空'),
})

export type WorkspaceDto = z.infer<typeof WorkspaceSchema>
export type WorkspaceWithProjectsDto = z.infer<typeof WorkspaceWithProjectsSchema>
export type CreateWorkspaceDto = z.infer<typeof CreateWorkspaceSchema>