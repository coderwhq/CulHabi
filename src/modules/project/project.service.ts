import { createId } from '@paralleldrive/cuid2'
import { eq, desc, asc, count, and, isNull } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { Project, Task, Workspace, TASK_STATUS_ENUM } from '../../db/schema.js'
import type {
  CreateProjectDto,
  UpdateProjectDto,
  CreateTaskDto,
  UpdateTaskDto,
  UpdateTaskStatusDto,
  ProjectWithTasksDto,
  DeleteTaskDto,
} from './project.dto.js'

const calculateNextScheduledDate = (currentScheduled: Date, rule: string): Date => {
  const nextDate = new Date(currentScheduled)
  
  if (rule === 'DAILY') {
    nextDate.setDate(nextDate.getDate() + 1)
  } else {
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
    const targetDayIndex = days.indexOf(rule)
    if (targetDayIndex !== -1) {
      const currentDay = nextDate.getDay()
      let daysToAdd = (targetDayIndex - currentDay + 7) % 7
      if (daysToAdd === 0) daysToAdd = 7
      nextDate.setDate(nextDate.getDate() + daysToAdd)
    }
  }
  return nextDate
}

const generateNextTask = (
  tx: Pick<typeof db, 'insert' | 'update' | 'query'>,
  baseTask: typeof Task.$inferSelect
): string | null => {
  if (!baseTask.scheduledDate || baseTask.repeatRule === 'NONE') return null
  const baseScheduled = new Date(baseTask.scheduledDate)
  if (Number.isNaN(baseScheduled.getTime())) return null

  const nextScheduled = calculateNextScheduledDate(baseScheduled, baseTask.repeatRule)
  const newId = createId()

  tx.insert(Task).values({
    id: newId,
    projectId: baseTask.projectId,
    title: baseTask.title,
    description: baseTask.description,
    points: baseTask.points,
    repeatRule: baseTask.repeatRule,
    scheduledDate: nextScheduled,
    status: TASK_STATUS_ENUM.IN_PROGRESS,
    completedAt: null,
    sortOrder: baseTask.sortOrder,
    nextTaskId: null,
    deletedAt: null,
  }).run()

  tx.update(Task).set({
    nextTaskId: newId,
  }).where(eq(Task.id, baseTask.id)).run()

  return newId
}

const isTailTask = async (task: typeof Task.$inferSelect) => {
  if (!task.nextTaskId) return true

  const nextTask = await db.query.Task.findFirst({ where: eq(Task.id, task.nextTaskId) })
  if (!nextTask) return true

  if (nextTask.deletedAt && !nextTask.nextTaskId) return true

  return false
}

export const projectService = {
  async create(data: CreateProjectDto) {
    // Ensure workspace exists
    const workspace = await db.query.Workspace.findFirst({
      where: eq(Workspace.id, data.workspaceId),
    })

    if (!workspace) {
      throw new Error('工作区未找到')
    }

    const id = createId()
    await db.insert(Project).values({
      id,
      ...data,
      startDate: data.startDate,
      endDate: data.endDate ?? null,
    })
    return this.findById(id)
  },

  async list(limit = 10, offset = 0, workspaceId?: string) {
    const where = workspaceId ? eq(Project.workspaceId, workspaceId) : undefined

    const list = await db.query.Project.findMany({
      where,
      orderBy: [desc(Project.createdAt)],
      limit,
      offset,
      with: {
        tasks: {
          where: isNull(Task.deletedAt),
          orderBy: [asc(Task.sortOrder), asc(Task.createdAt)],
        },
      },
    })

    const totalResult = await db.select({ count: count() })
      .from(Project)
      .where(where)
    
    const total = totalResult[0].count

    return { 
      list: list.map(project => ({
        ...project,
        tasks: project.tasks.map(task => ({
          ...task,
          createdAt: task.createdAt,
          updatedAt: task.updatedAt,
          completedAt: task.completedAt,
        })),
      })), 
      total 
    }
  },

  async findById(id: string): Promise<ProjectWithTasksDto | null> {
    const project = await db.query.Project.findFirst({
      where: eq(Project.id, id),
      with: {
        tasks: {
          where: isNull(Task.deletedAt),
          orderBy: [asc(Task.sortOrder), asc(Task.createdAt)],
        },
      },
    })
    
    if (!project) return null
    
    return {
      ...project,
      tasks: project.tasks.map(t => ({
        ...t,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        completedAt: t.completedAt,
      }))
    }
  },

  async update(id: string, data: UpdateProjectDto) {
    await db.update(Project).set(data).where(eq(Project.id, id))
    return this.findById(id)
  },

  async createTask(projectId: string, data: CreateTaskDto) {
    const id = createId()
    await db.insert(Task).values({
      id,
      projectId,
      ...data,
      scheduledDate: data.scheduledDate ?? null,
      status: 'IN_PROGRESS',
      nextTaskId: null,
      deletedAt: null,
    })
    return db.query.Task.findFirst({ where: eq(Task.id, id) })
  },

  async updateTask(taskId: string, data: UpdateTaskDto) {
    const task = await db.query.Task.findFirst({ where: and(eq(Task.id, taskId), isNull(Task.deletedAt)) })
    if (!task) return null
    await db.update(Task).set(data).where(eq(Task.id, taskId))

    return db.query.Task.findFirst({ where: eq(Task.id, taskId) })
  },

  async updateTaskStatus(taskId: string, status: UpdateTaskStatusDto['status']) {
    const task = await db.query.Task.findFirst({
      where: and(eq(Task.id, taskId), isNull(Task.deletedAt)),
    })
    if (!task) return null

    if (status !== 'DONE') {
      const updateData: Partial<typeof Task.$inferInsert> = { status, completedAt: null }
      await db.update(Task).set(updateData).where(eq(Task.id, taskId))
      return db.query.Task.findFirst({ where: eq(Task.id, taskId) })
    }

    const completedAt = task.completedAt ?? new Date()

    if (task.status === 'DONE') {
      await db.update(Task).set({
        status: 'DONE',
        completedAt,
      }).where(eq(Task.id, taskId))
      return db.query.Task.findFirst({ where: eq(Task.id, taskId) })
    }

    let generationBase: typeof Task.$inferSelect | null = null

    if (task.scheduledDate && task.repeatRule !== 'NONE') {
      if (!task.nextTaskId) {
        generationBase = task
      } else {
        const nextTask = await db.query.Task.findFirst({ where: eq(Task.id, task.nextTaskId) })
        if (!nextTask) {
          generationBase = task
        } else if (nextTask.deletedAt && !nextTask.nextTaskId) {
          generationBase = nextTask
        }
      }
    }

    db.transaction((tx) => {
      tx.update(Task).set({
        status: 'DONE',
        completedAt,
      }).where(eq(Task.id, taskId)).run()

      if (generationBase) {
        generateNextTask(tx, generationBase)
      }
    })

    return db.query.Task.findFirst({ where: eq(Task.id, taskId) })
  },

  async deleteTask(taskId: string, deleteMode: DeleteTaskDto['deleteMode']) {
    const task = await db.query.Task.findFirst({
      where: and(eq(Task.id, taskId), isNull(Task.deletedAt)),
    })
    if (!task) return null

    const tail = await isTailTask(task)
    if (!tail && deleteMode === 'STOP') {
      throw new Error('非末尾任务只能使用 SKIP 模式删除')
    }

    db.transaction((tx) => {
      tx.update(Task).set({
        deletedAt: new Date(),
      }).where(eq(Task.id, taskId)).run()

      if (tail && deleteMode === 'SKIP') {
        generateNextTask(tx, task)
      }
    })

    return { id: taskId }
  }
}
