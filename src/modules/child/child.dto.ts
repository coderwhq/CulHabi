import { z } from 'zod'
import { GENDER_ENUM, RELATIONSHIP_TYPE_ENUM, getEnumValues } from '../../db/schema.js'

export const GenderEnum = z.enum(getEnumValues(GENDER_ENUM))
export const RelationshipTypeEnum = z.enum(getEnumValues(RELATIONSHIP_TYPE_ENUM))

export const ParentInfoSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  phone: z.string().nullable(),
  avatar: z.string().nullable(),
  relationshipType: RelationshipTypeEnum.nullable(),
})

export const ChildSchema = z.object({
  id: z.string(),
  name: z.string(),
  birthDate: z.date().nullable(),
  gender: GenderEnum,
  profile: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const ChildWithParentsSchema = ChildSchema.extend({
  parents: z.array(ParentInfoSchema).default([]),
})

export const CreateChildSchema = z.object({
  name: z.string().min(1, '姓名不能为空'),
  birthDate: z.coerce.date().optional(),
  gender: GenderEnum,
  relationshipType: RelationshipTypeEnum.optional(),
  profile: z.string().nullable().optional(),
})

export const UpdateChildSchema = z.object({
  name: z.string().min(1).optional(),
  birthDate: z.coerce.date().optional(),
  gender: GenderEnum.optional(),
  profile: z.string().nullable().optional(),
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
