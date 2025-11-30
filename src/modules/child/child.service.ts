import { createId } from '@paralleldrive/cuid2'
import { and, eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { Child, ParentChild, User } from '../../db/schema.js'
import type { AddParentDto, ChildWithParentsDto, CreateChildDto, UpdateChildDto } from './child.dto.js'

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
        createdBy: userId,
      }).run()

      tx.insert(ParentChild).values({
        parentId: userId,
        childId: newChildId,
        relationshipType: data.relationshipType ?? null,
      }).run()
    })

    const createdChild = await this.findById(newChildId, userId)

    if (!createdChild) {
      throw new Error('Failed to load created child')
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

  async listForParent(parentId: string): Promise<ChildWithParentsDto[]> {
    const links = await db.query.ParentChild.findMany({
      where: eq(ParentChild.parentId, parentId),
      with: {
        child: {
          with: childWithParents,
        },
      },
    })

    return links
      .map((link) => normalizeChild(link.child))
      .filter((child): child is ChildWithParentsDto => Boolean(child))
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

  async addParent(childId: string, actorId: string, data: AddParentDto): Promise<ChildWithParentsDto | null> {
    const isParent = await hasParentLink(childId, actorId)
    if (!isParent) return null

    const userExists = await db.query.User.findFirst({
      where: eq(User.id, data.parentId),
    })

    if (!userExists) {
      throw new Error('Parent user not found')
    }

    await db.insert(ParentChild).values({
      parentId: data.parentId,
      childId,
      relationshipType: data.relationshipType ?? null,
    }).onConflictDoNothing()

    return this.findById(childId, actorId)
  },
}
