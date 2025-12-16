import { z } from 'zod'
import {
  PROJECT_CATEGORY_ENUM,
  PROJECT_STATUS_ENUM,
  TASK_REPEAT_RULE_ENUM,
  TASK_STATUS_ENUM,
  getEnumValues,
} from '../../db/schema.js'

export const ProjectCategoryEnum = z.enum(getEnumValues(PROJECT_CATEGORY_ENUM))
export const ProjectStatusEnum = z.enum(getEnumValues(PROJECT_STATUS_ENUM))
export const TaskRepeatRuleEnum = z.enum(getEnumValues(TASK_REPEAT_RULE_ENUM))
export const TaskStatusEnum = z.enum(getEnumValues(TASK_STATUS_ENUM))
export const DeleteTaskModeEnum = z.enum(['SKIP', 'STOP'])

// --- Project Schemas ---

export const ProjectSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  category: ProjectCategoryEnum,
  status: ProjectStatusEnum,
  startDate: z.date(),
  endDate: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const CreateProjectSchema = z.object({
  workspaceId: z.string().min(1, '工作区ID不能为空'),
  title: z.string().min(1, '标题不能为空'),
  description: z.string().optional(),
  category: ProjectCategoryEnum.optional(),
  startDate: z.preprocess((val) => (val ? new Date(val as string) : undefined), z.date()),
  endDate: z.preprocess((val) => (val === null ? null : val ? new Date(val as string) : undefined), z.date().nullable().optional()),
})


export const UpdateProjectSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  category: ProjectCategoryEnum.optional(),
  status: ProjectStatusEnum.optional(),
  startDate: z.preprocess((val) => (val ? new Date(val as string) : undefined), z.date().optional()),
  endDate: z.preprocess((val) => (val === null ? null : val ? new Date(val as string) : undefined), z.date().nullable().optional()),
})

// --- Task Schemas ---

export const TaskSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  points: z.number(),
  scheduledDate: z.date().nullable(),
  repeatRule: TaskRepeatRuleEnum,
  sortOrder: z.number().nullable(),
  nextTaskId: z.string().nullable(),
  status: TaskStatusEnum,
  completedAt: z.date().nullable(),
  deletedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const CreateTaskSchema = z.object({
  title: z.string().min(1, '标题不能为空'),
  description: z.string().optional(),
  points: z.number().int().min(0).default(0),
  scheduledDate: z.preprocess((val) => (val === null ? null : val ? new Date(val as string) : undefined), z.date().nullable().optional()),
  repeatRule: TaskRepeatRuleEnum.optional(),
}).refine(
  (data) => {
    // 如果 repeatRule 不等于 NONE，则 scheduledDate 必填
    if (data.repeatRule && data.repeatRule !== 'NONE') {
      return data.scheduledDate !== null && data.scheduledDate !== undefined
    }
    return true
  },
  {
    message: '重复任务必须设置执行日期',
    path: ['scheduledDate'],
  }
)

export const UpdateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  points: z.number().int().min(0).optional(),
  scheduledDate: z.preprocess((val) => (val === null ? null : val ? new Date(val as string) : undefined), z.date().nullable().optional()),
  repeatRule: TaskRepeatRuleEnum.optional(),
  sortOrder: z.number().optional(),
})

export const UpdateTaskStatusSchema = z.object({
  status: TaskStatusEnum,
})

export const DeleteTaskSchema = z.object({
  deleteMode: DeleteTaskModeEnum.default('SKIP'),
})

// --- Composite Schemas ---

export const ProjectWithTasksSchema = ProjectSchema.extend({
  tasks: z.array(TaskSchema).default([]),
})

export const CreateProjectSchemaWithoutWorkspace = CreateProjectSchema.omit({
  workspaceId: true,
})

export const AgentCreateProjectWithTasksSchema = CreateProjectSchemaWithoutWorkspace.extend({
  tasks: z
    .array(
      CreateTaskSchema
    )
    .default([]),
})


export type ProjectDto = z.infer<typeof ProjectWithTasksSchema>
export type CreateProjectDto = z.infer<typeof CreateProjectSchema>
export type CreateProjectWithoutWorkspaceDto = z.infer<typeof CreateProjectSchemaWithoutWorkspace>
export type UpdateProjectDto = z.infer<typeof UpdateProjectSchema>

export type TaskDto = z.infer<typeof TaskSchema>
export type CreateTaskDto = z.infer<typeof CreateTaskSchema>
export type UpdateTaskDto = z.infer<typeof UpdateTaskSchema>
export type UpdateTaskStatusDto = z.infer<typeof UpdateTaskStatusSchema>
export type DeleteTaskDto = z.infer<typeof DeleteTaskSchema>
export type ProjectWithTasksDto = z.infer<typeof ProjectWithTasksSchema>

export type CreateProjectWithTasksDto = z.infer<typeof AgentCreateProjectWithTasksSchema>
