import { z } from 'zod'

// 统一响应格式的类型定义
export const ResponseSchema = <T extends z.ZodType>(dataSchema: T) => 
  z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    message: z.string()
  })

export const PaginatedResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    success: z.boolean(),
    data: z.object({
      list: z.array(itemSchema),
      current: z.number().optional(),
      pageSize: z.number().optional(),
      total: z.number().optional(),
    }),
    message: z.string()
  })

export type ResponseType<T> = {
  success: boolean
  data?: T
  message: string
}

// 响应工具函数
export const createResponse = <T>(success: boolean, data?: T, message = ''): ResponseType<T> => ({
  success,
  data,
  message
})

// 成功的响应
export const successResponse = <T>(data: T, message = 'Success'): ResponseType<T> => 
  createResponse(true, data, message)

// 失败的响应
export const errorResponse = <T = null>(message: string, data?: T): ResponseType<T> => 
  createResponse(false, data, message)

// 分页响应类型定义
export type PaginatedDataType<T> = {
  list: T[]
  current?: number
  pageSize?: number
  total?: number
}

export type PaginatedResponseType<T> = {
  success: boolean
  data: PaginatedDataType<T>
  message: string
}

// 分页响应工具函数
export const paginatedResponse = <T>(
  list: T[], 
  current?: number, 
  pageSize?: number, 
  total?: number, 
  message = 'Success'
): PaginatedResponseType<T> => ({
  success: true,
  data: {
    list,
    current,
    pageSize,
    total
  },
  message
})