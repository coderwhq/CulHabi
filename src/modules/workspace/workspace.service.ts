import { createId } from '@paralleldrive/cuid2'
import { and, eq } from 'drizzle-orm'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { db } from '../../db/client.js'
import { Workspace, ParentChild } from '../../db/schema.js'
import { getWorkspaceBaseDir } from '../../lib/workspace-config.js'
import type { CreateWorkspaceDto, WorkspaceDto } from './workspace.dto.js'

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
      throw new Error('Child not found or access denied')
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
      throw new Error('Failed to create workspace')
    }

    return workspace
  },
}