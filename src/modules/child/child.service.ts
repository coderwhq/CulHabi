import { and, eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { child, parentChild, users } from '../../db/schema.js'
import type { AddParentDto, ChildWithParentsDto, CreateChildDto, UpdateChildDto } from './child.dto.js'

const childWithParents = {
  parents: {
    with: {
      parent: true,
    },
  },
} as const

const fetchChild = async (childId: string) => db.query.child.findFirst({
  where: eq(child.id, childId),
  with: childWithParents,
})

const normalizeChild = (child: Awaited<ReturnType<typeof fetchChild>>): ChildWithParentsDto | null => {
  if (!child) return null
  return { ...child, parents: child.parents ?? [] }
}

const hasParentLink = async (childId: string, parentId: string) => {
  const link = await db.query.parentChild.findFirst({
    where: and(
      eq(parentChild.childId, childId),
      eq(parentChild.parentId, parentId)
    ),
  })

  return Boolean(link)
}

export const childService = {
  async create(data: CreateChildDto, userId: string): Promise<ChildWithParentsDto> {
    const child = await db.transaction(async (tx) => {
      const [created] = await tx.insert(child).values({
        name: data.name,
        birthDate: data.birthDate ?? null,
        gender: data.gender,
        createdBy: userId,
      }).returning()

      await tx.insert(parentChild).values({
        parentId: userId,
        childId: created.id,
        relationshipType: data.relationshipType ?? null,
      }).onConflictDoNothing()

      return created
    })

    const createdChild = await this.findById(child.id, userId)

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
    const links = await db.query.parentChild.findMany({
      where: eq(parentChild.parentId, parentId),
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

    const updateData: Partial<typeof child.$inferInsert> = {}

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

    await db.update(child)
      .set(updateData)
      .where(eq(child.id, childId))

    return this.findById(childId, parentId)
  },

  async addParent(childId: string, actorId: string, data: AddParentDto): Promise<ChildWithParentsDto | null> {
    const isParent = await hasParentLink(childId, actorId)
    if (!isParent) return null

    const userExists = await db.query.users.findFirst({
      where: eq(users.id, data.parentId),
    })

    if (!userExists) {
      throw new Error('Parent user not found')
    }

    await db.insert(parentChild).values({
      parentId: data.parentId,
      childId,
      relationshipType: data.relationshipType ?? null,
    }).onConflictDoNothing()

    return this.findById(childId, actorId)
  },
}
