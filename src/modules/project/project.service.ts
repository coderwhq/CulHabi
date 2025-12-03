import { createId } from '@paralleldrive/cuid2'
import { eq, desc, asc, count } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { Project, Task, Workspace } from '../../db/schema.js'
import type {
  CreateProjectDto,
  UpdateProjectDto,
  CreateTaskDto,
  UpdateTaskDto,
  ProjectWithTasksDto,
} from './project.dto.js'

const calculateNextDueDate = (currentDue: Date, rule: string): Date => {
  const nextDate = new Date(currentDue)
  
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
      dueTime: data.dueTime ?? null,
      status: 'IN_PROGRESS',
    })
    return db.query.Task.findFirst({ where: eq(Task.id, id) })
  },

  async updateTask(taskId: string, data: UpdateTaskDto) {
    const task = await db.query.Task.findFirst({ where: eq(Task.id, taskId) })
    if (!task) return null

    // Check if status is changing to DONE
    if (data.status === 'DONE' && task.status !== 'DONE') {
      return await db.transaction(async (tx) => {
        const now = new Date()
        
        // 1. Mark current as done
        await tx.update(Task).set({
          ...data,
          status: 'DONE',
          completedAt: now,
        }).where(eq(Task.id, taskId))

        // 2. Create new task if dueTime exists
        if (task.dueTime) {
            const currentDue = new Date(task.dueTime)
            const nextDue = calculateNextDueDate(currentDue, task.repeatRule)
            
            const newId = createId()
            await tx.insert(Task).values({
                id: newId,
                projectId: task.projectId,
                title: task.title,
                description: task.description,
                points: task.points,
                repeatRule: task.repeatRule,
                dueTime: nextDue.toISOString(),
                status: 'IN_PROGRESS',
                completedAt: null,
                sortOrder: task.sortOrder,
            })
        }
        
        return tx.query.Task.findFirst({ where: eq(Task.id, taskId) })
      })
    } else {
      // Normal update
      const updateData: Partial<typeof Task.$inferInsert> = { ...data }
      
      // If status is changed to something else than DONE, reset completedAt
      if (data.status && data.status !== 'DONE') {
        updateData.completedAt = null
      }

      await db.update(Task).set(updateData).where(eq(Task.id, taskId))
      
      return db.query.Task.findFirst({ where: eq(Task.id, taskId) })
    }
  },

  async deleteTask(taskId: string) {
    await db.delete(Task).where(eq(Task.id, taskId))
    return { id: taskId }
  }
}
