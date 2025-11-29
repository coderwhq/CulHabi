import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { sign, jwt } from 'hono/jwt'
import { userService } from './user.service.js'
import { CreateUserSchema, UpdateUserSchema, UserSchema, LoginUserSchema } from './user.dto.js'
import { ResponseSchema, successResponse, errorResponse } from '../../lib/response.js'

type Variables = {
  jwtPayload: {
    sub: string
    role: string
    exp: number
  }
}

export const userRoutes = new OpenAPIHono<{ Variables: Variables }>()

userRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/login',
    tags: ['Users'],
    request: {
      body: {
        content: {
          'application/json': {
            schema: LoginUserSchema
          }
        }
      }
    },
    responses: {
      200: {
        description: 'Login successful',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({
              token: z.string(),
              user: UserSchema
            }))
          }
        }
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({}))
          }
        }
      }
    }
  }),
  async (c) => {
    const data = c.req.valid('json')
    try {
      const user = await userService.login(data)
      const payload = {
        sub: user.id,
        role: 'user',
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
      }
      const secret = process.env.JWT_SECRET ?? 'fallback_secret'
      const token = await sign(payload, secret)
      
      return c.json(successResponse({
        token,
        user,
      }, 'Login successful'))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid credentials'
      return c.json(errorResponse(message), 401)
    }
  }
)

userRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/',
    tags: ['Users'],
    request: {
      body: {
        content: {
          'application/json': {
            schema: CreateUserSchema
          }
        }
      }
    },
    responses: {
      201: {
        description: 'User created',
        content: {
          'application/json': {
            schema: ResponseSchema(UserSchema)
          }
        }
      },
      400: {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({}))
          }
        }
      }
    }
  }),
  async (c) => {
    const data = c.req.valid('json')
    try {
      const user = await userService.create(data)
      return c.json(successResponse(user, 'User created successfully'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Bad request'
      return c.json(errorResponse(message), 400)
    }
  }
)

userRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['Users'],
    request: {
      params: z.object({
        id: z.string()
      })
    },
    responses: {
      200: {
        description: 'User found',
        content: {
          'application/json': {
            schema: ResponseSchema(UserSchema)
          }
        }
      },
      404: {
        description: 'User not found',
      }
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const user = await userService.findById(id)
    
    if (!user) {
      return c.json(errorResponse('User not found'), 404)
    }
    
    return c.json(successResponse(user))
  }
)

userRoutes.use('/me', (c, next) => {
  const jwtMiddleware = jwt({
    secret: process.env.JWT_SECRET ?? 'fallback_secret'
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
  return jwtMiddleware(c as any, next)
})

userRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/me',
    tags: ['Users'],
    security: [
      {
        Bearer: []
      }
    ],
    responses: {
      200: {
        description: 'Current user profile',
        content: {
          'application/json': {
            schema: ResponseSchema(UserSchema)
          }
        }
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({}))
          }
        }
      },
      404: {
        description: 'User not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({}))
          }
        }
      }
    }
  }),
  async (c) => {
    const payload = c.get('jwtPayload')
    const user = await userService.findById(payload.sub)
    
    if (!user) {
      return c.json(errorResponse('User not found'), 404)
    }
    
    return c.json(successResponse(user))
  }
)

userRoutes.openapi(
  createRoute({
    method: 'patch',
    path: '/{id}',
    tags: ['Users'],
    request: {
      params: z.object({
        id: z.string()
      }),
      body: {
        content: {
          'application/json': {
            schema: UpdateUserSchema
          }
        }
      }
    },
    responses: {
      200: {
        description: 'User updated',
        content: {
          'application/json': {
            schema: ResponseSchema(UserSchema)
          }
        }
      },
      404: {
        description: 'User not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({}))
          }
        }
      }
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const data = c.req.valid('json')
    
    const user = await userService.update(id, data)
    
    if (!user) {
      return c.json(errorResponse('User not found'), 404)
    }
    
    return c.json(successResponse(user, 'User updated successfully'))
  }
)



