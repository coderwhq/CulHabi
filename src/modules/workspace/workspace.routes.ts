import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { workspaceService } from './workspace.service.js'
import { CreateWorkspaceSchema, WorkspaceSchema } from './workspace.dto.js'
import { ResponseSchema, errorResponse, successResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'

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
      return c.json(successResponse(workspace, 'Workspace created'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create workspace'
      return c.json(errorResponse(message), 400)
    }
  }
)