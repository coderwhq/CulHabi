import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { childService } from './child.service.js'
import {
  AddParentSchema,
  ChildWithParentsSchema,
  CreateChildSchema,
  UpdateChildSchema,
} from './child.dto.js'
import { ResponseSchema, errorResponse, successResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'

export const childRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

childRoutes.use('*', auth)

childRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/',
    tags: ['Children'],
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
      return c.json(successResponse(child, 'Child created'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create child'
      return c.json(errorResponse(message), 400)
    }
  }
)

childRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/',
    tags: ['Children'],
    security: [
      {
        Bearer: [],
      },
    ],
    responses: {
      200: {
        description: 'List children for current user',
        content: {
          'application/json': {
            schema: ResponseSchema(z.array(ChildWithParentsSchema)),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const list = await childService.listForParent(payload.sub)
    return c.json(successResponse(list))
  }
)

childRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['Children'],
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
      return c.json(errorResponse('Child not found'), 404)
    }

    return c.json(successResponse(child))
  }
)

childRoutes.openapi(
  createRoute({
    method: 'patch',
    path: '/{id}',
    tags: ['Children'],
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

    const child = await childService.update(id, payload.sub, data)

    if (!child) {
      return c.json(errorResponse('Child not found or access denied'), 404)
    }

    return c.json(successResponse(child, 'Child updated'))
  }
)

childRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/{id}/parents',
    tags: ['Children'],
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
            schema: AddParentSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Parent linked to child',
        content: {
          'application/json': {
            schema: ResponseSchema(ChildWithParentsSchema),
          },
        },
      },
      400: {
        description: 'Invalid parent',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
      404: {
        description: 'Child not found or no access',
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
      const child = await childService.addParent(id, payload.sub, data)

      if (!child) {
        return c.json(errorResponse('Child not found or access denied'), 404)
      }

      return c.json(successResponse(child, 'Parent linked'))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add parent'
      return c.json(errorResponse(message), 400)
    }
  }
)
