import { streamSSE } from 'hono/streaming'
import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { AgentChatRequestSchema, AgentChatResponseSchema, AgentProjectCreateSchema } from './agent.dto.js'
import { agentService } from './agent.service.js'
import { ResponseSchema, errorResponse, successResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'
import { ProjectWithTasksSchema } from '../project/project.dto.js'

export const agentRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

agentRoutes.use('*', auth)

agentRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/project',
    tags: ['Agent'],
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: AgentProjectCreateSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Agent create project with tasks',
        content: {
          'application/json': {
            schema: ResponseSchema(ProjectWithTasksSchema),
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
    const { workspaceId, ...projectPayload } = c.req.valid('json')
    try {
      const project = await agentService.createProjectWithTasks(workspaceId, projectPayload)
      if (!project) throw new Error('创建计划失败')
      return c.json(successResponse(project, '计划创建成功'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : '创建计划失败'
      return c.json(errorResponse(message), 400)
    }
  }
)

agentRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/chat',
    tags: ['Agent'],
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: AgentChatRequestSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Start agent chat',
        content: {
          'application/json': {
            schema: ResponseSchema(AgentChatResponseSchema),
          },
        },
      },
    },
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const { query, workspaceId, id } = c.req.valid('json')

    const result = await agentService.createAgentChatJob({
      id: id ?? undefined,
      workspaceId,
      userId: payload.sub,
      query,
    })

    return c.json(successResponse(result))
  }
)

agentRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/chat/{id}',
    tags: ['Agent'],
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: {
        description: 'Agent chat SSE stream',
        content: {
          'text/event-stream': {
            schema: z.string(),
          },
        },
      },
    },
  }),
  async (c) => {
    const { id } = c.req.valid('param')

    return streamSSE(c, async (stream) => {
      const unsubscribe = await agentService.subscribeChat(id, (data) => {
        stream.writeSSE({
          data: JSON.stringify(data),
          event: 'message',
        })
      })

      stream.onAbort(async () => {
        await unsubscribe()
      })

      // Keep connection alive
      await new Promise(() => {})
    })
  }
)
