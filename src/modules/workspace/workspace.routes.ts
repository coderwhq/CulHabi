import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { workspaceService } from './workspace.service.js'
import { CreateWorkspaceSchema, WorkspaceSchema, WorkspaceWithProjectsSchema } from './workspace.dto.js'
import { ResponseSchema, errorResponse, successResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'
import { and, eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { ParentChild } from '../../db/schema.js'

export const workspaceRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

workspaceRoutes.use('*', auth)

workspaceRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/',
    tags: ['Workspace'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      body: {
        content: {
          'application/json': {
            schema: CreateWorkspaceSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Workspace created',
        content: {
          'application/json': {
            schema: ResponseSchema(WorkspaceSchema),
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
      const workspace = await workspaceService.create(data, payload.sub)
      return c.json(successResponse(workspace, '工作区创建成功'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : '创建工作区失败'
      return c.json(errorResponse(message), 400)
    }
  }
)

workspaceRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/child/{childId}',
    tags: ['Workspace'],
    security: [
      {
        Bearer: [],
      },
    ],
    request: {
      params: z.object({
        childId: z.string(),
      }),
    },
    responses: {
      200: {
        description: 'Workspace with projects and tasks',
        content: {
          'application/json': {
            schema: ResponseSchema(WorkspaceWithProjectsSchema),
          },
        },
      },
      404: {
        description: 'Workspace not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
      400: {
        description: 'Bad request',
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
    const { childId } = c.req.valid('param')

    try {
      // Verify that the user has access to this child
      const parentChild = await db.query.ParentChild.findFirst({
        where: and(
          eq(ParentChild.parentId, payload.sub),
          eq(ParentChild.childId, childId)
        ),
      })

      if (!parentChild) {
        return c.json(errorResponse('未找到孩子或拒绝访问'), 404)
      }

      const workspace = await workspaceService.findByChildId(childId)

      if (!workspace) {
        return c.json(errorResponse('未找到工作区'), 404)
      }

      return c.json(successResponse(workspace))
    } catch (error) {
      const message = error instanceof Error ? error.message : '获取工作区失败'
      return c.json(errorResponse(message), 400)
    }
  }
)