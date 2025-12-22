import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { childService } from './child.service.js'
import {
  ChildWithParentsSchema,
  CreateChildSchema,
  UpdateChildSchema,
} from './child.dto.js'
import { ResponseSchema, errorResponse, successResponse, PaginatedResponseSchema, paginatedResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'

export const childRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

childRoutes.use('*', auth)

childRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/',
    tags: ['Child'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      body: {
        content: {
          'application/json': {
            schema: CreateChildSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Child created',
        content: {
          'application/json': {
            schema: ResponseSchema(ChildWithParentsSchema),
          },
        },
      },
      400: {
        description: 'Invalid request',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const data = c.req.valid('json')

    try {
      const child = await childService.create(data, payload.sub)
      return c.json(successResponse(child, '孩子创建成功'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : '创建孩子失败'
      return c.json(errorResponse(message), 400)
    }
  }
)

childRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/',
    tags: ['Child'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      query: z.object({
        limit: z.coerce.number().min(1).max(100).default(10),
        offset: z.coerce.number().min(0).default(0),
      }),
    },
    responses: {
      200: {
        description: 'List child for current user',
        content: {
          'application/json': {
            schema: PaginatedResponseSchema(ChildWithParentsSchema),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const { limit, offset } = c.req.valid('query')
    const { list, total } = await childService.listForParent(payload.sub, limit, offset)
    const current = Math.floor(offset / limit) + 1
    return c.json(paginatedResponse(list, current, limit, total))
  }
)

childRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['Child'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: {
        description: 'Child found',
        content: {
          'application/json': {
            schema: ResponseSchema(ChildWithParentsSchema),
          },
        },
      },
      404: {
        description: 'Child not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const { id } = c.req.valid('param')

    const child = await childService.findById(id, payload.sub)

    if (!child) {
      return c.json(errorResponse('未找到孩子'), 404)
    }

    return c.json(successResponse(child))
  }
)

childRoutes.openapi(
  createRoute({
    method: 'patch',
    path: '/{id}',
    tags: ['Child'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      params: z.object({
        id: z.string(),
      }),
      body: {
        content: {
          'application/json': {
            schema: UpdateChildSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Child updated',
        content: {
          'application/json': {
            schema: ResponseSchema(ChildWithParentsSchema),
          },
        },
      },
      400: {
        description: 'Update failed',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
      404: {
        description: 'Child not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const { id } = c.req.valid('param')
    const data = c.req.valid('json')

    try {
      const child = await childService.update(id, payload.sub, data)

      if (!child) {
        return c.json(errorResponse('未找到孩子或拒绝访问'), 404)
      }

      return c.json(successResponse(child, '孩子更新成功'))
    } catch (error) {
      const message = error instanceof Error ? error.message : '更新孩子失败'
      return c.json(errorResponse(message), 400)
    }
  }
)

childRoutes.openapi(
  createRoute({
    method: 'delete',
    path: '/{id}',
    tags: ['Child'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: {
        description: 'Child deleted',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({ success: z.boolean() })),
          },
        },
      },
      404: {
        description: 'Child not found or access denied',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const { id } = c.req.valid('param')

    const success = await childService.delete(id, payload.sub)

    if (!success) {
      return c.json(errorResponse('未找到孩子或拒绝访问'), 404)
    }

    return c.json(successResponse({ success: true }, '孩子删除成功'))
  }
)
