import { z } from 'zod'

export const UserSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  phone: z.string().nullable(),
  avatar: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const CreateUserSchema = z.object({
  name: z.string().optional(),
  phone: z.string().min(1, 'Phone is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export const LoginUserSchema = z.object({
  phone: z.string().min(1, 'Phone is required'),
  password: z.string().min(1, 'Password is required'),
})

export const LoginResponseSchema = z.object({
  token: z.string(),
  user: UserSchema
})

export const UpdateUserSchema = z.object({
  name: z.string().optional(),
  avatar: z.string().optional(),
})

export type UserDto = z.infer<typeof UserSchema>
export type CreateUserDto = z.infer<typeof CreateUserSchema>
export type LoginUserDto = z.infer<typeof LoginUserSchema>
export type UpdateUserDto = z.infer<typeof UpdateUserSchema>