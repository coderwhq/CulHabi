import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { fileService } from './file.service.js'
import { FileSchema } from './file.dto.js'
import { ResponseSchema, successResponse, errorResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'

export const fileRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

fileRoutes.use('/*', auth)

fileRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/upload',
    tags: ['File'],
    security: [
      {
        Bearer: []
      }
    ],
    request: {
      body: {
        content: {
          'multipart/form-data': {
            schema: z.object({
              file: z.instanceof(File).openapi({
                type: 'string',
                format: 'binary',
                description: 'File to upload'
              })
            })
          }
        }
      }
    },
    responses: {
      201: {
        description: 'File uploaded',
        content: {
          'application/json': {
            schema: ResponseSchema(FileSchema)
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
    const body = await c.req.parseBody()
    const file = body['file']

    if (!(file instanceof File)) {
      return c.json(errorResponse('File is required'), 400)
    }

    try {
      const result = await fileService.upload(file)
      return c.json(successResponse(result, 'File uploaded successfully'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed'
      return c.json(errorResponse(message), 400)
    }
  }
)

fileRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['File'],
    security: [
      {
        Bearer: []
      }
    ],
    request: {
      params: z.object({
        id: z.string()
      })
    },
    responses: {
      200: {
        description: 'File found',
        content: {
          'application/json': {
            schema: ResponseSchema(FileSchema)
          }
        }
      },
      404: {
        description: 'File not found',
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
    const file = await fileService.findById(id)

    if (!file) {
      return c.json(errorResponse('File not found'), 404)
    }

    return c.json(successResponse(file))
  }
)