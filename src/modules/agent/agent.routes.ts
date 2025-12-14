import { streamSSE } from 'hono/streaming'
import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { AgentChatRequestSchema, AgentChatResponseSchema } from './agent.dto.js'
import { agentService } from './agent.service.js'
import { ResponseSchema, successResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'


export const agentRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

agentRoutes.use('*', auth)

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
