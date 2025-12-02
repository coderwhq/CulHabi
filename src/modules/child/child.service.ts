import { createId } from '@paralleldrive/cuid2'
import { and, eq, count } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { Child, ParentChild } from '../../db/schema.js'
import type { ChildWithParentsDto, CreateChildDto, UpdateChildDto } from './child.dto.js'
import { workspaceService } from '../workspace/workspace.service.js'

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

    await workspaceService.create({
      name: `${data.name}的空间`,
      description: `${data.name}会在这个空间内学习和成长`,
      childId: newChildId,
    }, userId).then(() => {}).catch((err) => {
      throw new Error(err.message || '创建孩子的工作区失败')
    })

    const createdChild = await this.findById(newChildId, userId)

    if (!createdChild) {
      throw new Error('加载创建的孩子失败')
    }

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

    return this.findById(childId, parentId)
  },

  async delete(childId: string, parentId: string): Promise<boolean> {
    const isParent = await hasParentLink(childId, parentId)
    if (!isParent) return false

    await db.delete(Child).where(eq(Child.id, childId))
    return true
  },
}
