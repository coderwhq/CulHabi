import { z } from 'zod'

export const GenderEnum = z.enum(['MALE', 'FEMALE', 'PREFER_NOT_TO_SAY'])
export const RelationshipTypeEnum = z.enum(['MOTHER', 'FATHER'])

export const ParentInfoSchema = z.object({
  parentId: z.string(),
  relationshipType: RelationshipTypeEnum.nullable(),
  parent: z.object({
    id: z.string(),
    name: z.string().nullable(),
    phone: z.string().nullable(),
  }).optional(),
})

export const ChildSchema = z.object({
  id: z.string(),
  name: z.string(),
  birthDate: z.date().nullable(),
  gender: GenderEnum,
  createdBy: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const ChildWithParentsSchema = ChildSchema.extend({
  parents: z.array(ParentInfoSchema).default([]),
})

export const CreateChildSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  birthDate: z.coerce.date().optional(),
  gender: GenderEnum,
  relationshipType: RelationshipTypeEnum.optional(),
})

export const UpdateChildSchema = z.object({
  name: z.string().min(1).optional(),
  birthDate: z.coerce.date().optional(),
  gender: GenderEnum.optional(),
})

export const AddParentSchema = z.object({
  parentId: z.string(),
  relationshipType: RelationshipTypeEnum.optional(),
})

export type ChildDto = z.infer<typeof ChildSchema>
export type ChildWithParentsDto = z.infer<typeof ChildWithParentsSchema>
export type CreateChildDto = z.infer<typeof CreateChildSchema>
export type UpdateChildDto = z.infer<typeof UpdateChildSchema>
export type AddParentDto = z.infer<typeof AddParentSchema>
