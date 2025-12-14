import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { swaggerUI } from '@hono/swagger-ui'
import { userRoutes } from './user/user.routes.js'
import { childRoutes } from './child/child.routes.js'
import { fileRoutes } from './file/file.routes.js'
import { projectRoutes } from './project/project.routes.js'
import { workspaceRoutes } from './workspace/workspace.routes.js'
import { agentRoutes } from './agent/agent.routes.js'
import { ResponseSchema, successResponse } from '../lib/response.js'
import type { AuthVariables } from '../lib/auth.js'

const routerApp = new OpenAPIHono<{ Variables: AuthVariables }>()

routerApp.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
})

routerApp.route('/user', userRoutes)
routerApp.route('/child', childRoutes)
routerApp.route('/file', fileRoutes)
routerApp.route('/workspace', workspaceRoutes)
routerApp.route('/project', projectRoutes)
routerApp.route('/agent', agentRoutes)

routerApp.openapi(
  createRoute({
    method: 'get',
    path: '/health',
    responses: {
      200: {
        description: 'Health check',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({
              status: z.string()
            }))
          }
        }
      }
    }
  }),
  (c) => {
    return c.json(successResponse({ status: 'ok' }))
  }
)

routerApp.doc('/openapi', {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'CulHabi API',
  },
})

routerApp.get('/docs', swaggerUI({ url: '/openapi' }))

routerApp.get('/', (c) => {
  return c.json(successResponse({
    message: 'CulHabi API 已就绪',
    docs: '/docs',
    openapi: '/openapi'
  }))
})

export { routerApp }
