import { createId } from '@paralleldrive/cuid2'
import { and, eq, count } from 'drizzle-orm'
import { readFile, writeFile } from 'node:fs/promises'
import { db } from '../../db/client.js'
import { Child, ParentChild, Workspace } from '../../db/schema.js'
import type { ChildWithParentsDto, CreateChildDto, UpdateChildDto } from './child.dto.js'
import { workspaceService } from '../workspace/workspace.service.js'
import { getWorkspaceFullPath } from '../../lib/workspace-config.js'

const childWithParents = {
  parents: {
    with: {
      parent: true,
    },
  },
} as const

const fetchChild = async (childId: string) => db.query.Child.findFirst({
  where: eq(Child.id, childId),
  with: childWithParents,
})

const normalizeChild = (child: Awaited<ReturnType<typeof fetchChild>>): ChildWithParentsDto | null => {
  if (!child) return null
  return {
    ...child,
    parents: child.parents.map((p) => ({
      id: p.parent.id,
      name: p.parent.name,
      phone: p.parent.phone,
      avatar: p.parent.avatar,
      relationshipType: p.relationshipType,
    })),
  }
}

const hasParentLink = async (childId: string, parentId: string) => {
  const link = await db.query.ParentChild.findFirst({
    where: and(
      eq(ParentChild.childId, childId),
      eq(ParentChild.parentId, parentId)
    ),
  })

  return Boolean(link)
}

const formatGender = (gender: CreateChildDto['gender']) => {
  if (gender === 'MALE') return '男'
  if (gender === 'FEMALE') return '女'
  return '未透露'
}

const calculateAge = (birthDate: Date | null): string => {
  if (!birthDate) return '未填写'
  const date = birthDate
  if (Number.isNaN(date.getTime())) return '未填写'

  const today = new Date()
  let age = today.getFullYear() - date.getFullYear()
  const monthDiff = today.getMonth() - date.getMonth()
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
    age--
  }
  
  return age >= 0 ? `${age}岁` : '未填写'
}

const buildChildProfileText = (
  child: ChildWithParentsDto,
) => {
  const lines = [
    `- 姓名：<child_name>${child.name}</child_name>`,
    `- 性别：<child_gender>${formatGender(child.gender)}</child_gender>`,
    `- 年龄：<child_age>${calculateAge(child.birthDate)}</child_age>`,
    `- 孩子简介：<child_profile>${child.profile?.trim() || '未填写'}</child_profile>`,
  ]

  return lines.join('\n')
}

const replaceProfileSection = (content: string, profileText: string) => {
  const headerToken = '# 孩子的信息'
  const headerIndex = content.indexOf(headerToken)

  if (headerIndex === -1) {
    return null
  }

  const headerLineEnd = content.indexOf('\n', headerIndex)
  const headerEndIndex = headerLineEnd === -1 ? content.length : headerLineEnd
  const beforeProfile = content.slice(0, headerEndIndex + 1)

  const nextHeaderIndex = content.indexOf('\n# ', headerEndIndex + 1)
  const afterProfile = nextHeaderIndex === -1 ? '' : content.slice(nextHeaderIndex)
  const normalizedAfter = afterProfile.replace(/^\n+/, '')

  return `${beforeProfile}\n${profileText}\n\n${normalizedAfter}`
}

const updateWorkspaceClaudeProfile = async (workspacePath: string, profileText: string) => {
  const claudeFilePath = getWorkspaceFullPath(workspacePath, 'CLAUDE.md')
  const content = await readFile(claudeFilePath, 'utf-8')

  const updated = content.includes('{{profile}}')
    ? content.replace('{{profile}}', profileText)
    : replaceProfileSection(content, profileText)

  if (!updated) {
    throw new Error('CLAUDE.md 缺少 {{profile}} 占位符或孩子信息段落')
  }

  await writeFile(claudeFilePath, updated, 'utf-8')
}

export const childService = {
  async create(data: CreateChildDto, userId: string): Promise<ChildWithParentsDto> {
    const newChildId = createId()

    db.transaction((tx) => {
      tx.insert(Child).values({
        id: newChildId,
        name: data.name,
        birthDate: data.birthDate ?? null,
        gender: data.gender,
        profile: data.profile,
      }).run()

      tx.insert(ParentChild).values({
        parentId: userId,
        childId: newChildId,
        ...(data.relationshipType ? { relationshipType: data.relationshipType } : {}),
      }).run()
    })

    let workspace: Awaited<ReturnType<typeof workspaceService.create>>
    try {
      workspace = await workspaceService.create({
        name: `${data.name}的空间`,
        description: `${data.name}会在这个空间内学习和成长`,
        childId: newChildId,
      }, userId)
    } catch (err) {
      const message = err instanceof Error ? err.message : '创建孩子的工作区失败'
      throw new Error(message)
    }

    const createdChild = await this.findById(newChildId, userId)

    if (!createdChild) {
      throw new Error('加载创建的孩子失败')
    }

    const profileText = buildChildProfileText(createdChild)
    await updateWorkspaceClaudeProfile(workspace.path, profileText)

    return createdChild
  },

  async findById(childId: string, parentId?: string): Promise<ChildWithParentsDto | null> {
    const child = await fetchChild(childId)
    if (!child) return null

    if (parentId) {
      const isParent = child.parents?.some((link) => link.parentId === parentId)
      if (!isParent) return null
    }

    return normalizeChild(child)
  },

  async listForParent(parentId: string, limit = 10, offset = 0): Promise<{ list: ChildWithParentsDto[], total: number }> {
    const links = await db.query.ParentChild.findMany({
      where: eq(ParentChild.parentId, parentId),
      with: {
        child: {
          with: childWithParents,
        },
      },
      limit,
      offset,
    })

    const totalResult = await db.select({ count: count() })
      .from(ParentChild)
      .where(eq(ParentChild.parentId, parentId))
    
    const total = totalResult[0].count

    const list = links
      .map((link) => normalizeChild(link.child))
      .filter((child): child is ChildWithParentsDto => Boolean(child))

    return { list, total }
  },

  async update(childId: string, parentId: string, data: UpdateChildDto): Promise<ChildWithParentsDto | null> {
    const isParent = await hasParentLink(childId, parentId)
    if (!isParent) return null

    const updateData: Partial<typeof Child.$inferInsert> = {}

    if (data.name !== undefined) {
      updateData.name = data.name
    }

    if (data.gender !== undefined) {
      updateData.gender = data.gender
    }

    if (data.profile !== undefined) {
      updateData.profile = data.profile
    }

    if (data.birthDate !== undefined) {
      updateData.birthDate = data.birthDate ?? null
    }

    if (Object.keys(updateData).length === 0) {
      return this.findById(childId, parentId)
    }

    await db.update(Child)
      .set(updateData)
      .where(eq(Child.id, childId))

    const updatedChild = await this.findById(childId, parentId)

    if (!updatedChild) {
      return null
    }

    const workspace = await db.query.Workspace.findFirst({
      where: eq(Workspace.childId, childId),
      columns: {
        path: true,
      },
    })

    if (!workspace) {
      throw new Error('未找到孩子的工作区')
    }

    const profileText = buildChildProfileText(updatedChild)
    await updateWorkspaceClaudeProfile(workspace.path, profileText)

    return updatedChild
  },

  async delete(childId: string, parentId: string): Promise<boolean> {
    const isParent = await hasParentLink(childId, parentId)
    if (!isParent) return false

    await db.delete(Child).where(eq(Child.id, childId))
    return true
  },
}
