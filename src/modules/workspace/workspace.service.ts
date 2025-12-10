import { createId } from '@paralleldrive/cuid2'
import { and, eq, isNull } from 'drizzle-orm'
import { copyFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { db } from '../../db/client.js'
import { Workspace, ParentChild, Project, Task } from '../../db/schema.js'
import { getWorkspaceBaseDir } from '../../lib/workspace-config.js'
import type { CreateWorkspaceDto, WorkspaceDto, WorkspaceWithProjectsDto } from './workspace.dto.js'

export const workspaceService = {
  async create(data: CreateWorkspaceDto, userId: string): Promise<WorkspaceDto> {
    // Verify parent-child relationship
    const parentChild = await db.query.ParentChild.findFirst({
      where: and(
        eq(ParentChild.parentId, userId),
        eq(ParentChild.childId, data.childId)
      ),
    })

    if (!parentChild) {
      throw new Error('未找到孩子')
    }

    // 生成简单的工作区路径：用户ID-工作区名称-时间戳
    const sanitizedName = data.name
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\p{L}\p{N}-]/gu, '')
    const timestamp = Date.now()
    const path = `${userId}-${sanitizedName}-${timestamp}`
    const workspacePath = join(getWorkspaceBaseDir(), path)

    // 创建文件夹
    await mkdir(workspacePath, { recursive: true })

    // 建立CLAUDE.md文件
    const claudeTemplatePath = join(process.cwd(), 'resources', 'CLAUDE.md')
    const claudeTargetPath = join(workspacePath, 'CLAUDE.md')
    await copyFile(claudeTemplatePath, claudeTargetPath)

    const newWorkspaceId = createId()

    await db.insert(Workspace).values({
      id: newWorkspaceId,
      name: data.name,
      description: data.description,
      path: path,
      childId: data.childId,
      status: 'ACTIVE',
    })

    const workspace = await db.query.Workspace.findFirst({
      where: eq(Workspace.id, newWorkspaceId),
    })

    if (!workspace) {
      throw new Error('创建工作区失败')
    }

    return workspace
  },

  async findByChildId(childId: string): Promise<WorkspaceWithProjectsDto | null> {
    // 目前只使用第一个工作区
    const workspace = await db.query.Workspace.findFirst({
      where: eq(Workspace.childId, childId),
      with: {
        projects: {
          with: {
            tasks: {
              where: isNull(Task.deletedAt),
            },
          },
        },
      },
    })

    if (!workspace) return null

    return {
      ...workspace,
      projects: workspace.projects.map(project => ({
        ...project,
        tasks: project.tasks.map(task => ({
          ...task,
          createdAt: task.createdAt,
          updatedAt: task.updatedAt,
          completedAt: task.completedAt,
        })),
      })),
    }
  },
}
