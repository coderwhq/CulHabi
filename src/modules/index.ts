import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { swaggerUI } from '@hono/swagger-ui'
import { userRoutes } from './user/user.routes.js'

const routerApp = new OpenAPIHono()

routerApp.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
})

routerApp.route('/user', userRoutes)

routerApp.openapi(
  createRoute({
    method: 'get',
    path: '/health',
    responses: {
      200: {
        description: 'Health check',
        content: {
          'application/json': {
            schema: z.object({
              status: z.string()
            })
          }
        }
      }
    }
  }),
  (c) => {
    return c.json({ status: 'ok' })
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
  return c.json({
    message: 'CulHabi API ready',
    docs: '/docs',
    openapi: '/openapi'
  })
})

export { routerApp }