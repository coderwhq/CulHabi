import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { projectService } from './project.service.js'
import {
  CreateProjectSchema,
  ProjectSchema,
  ProjectWithTasksSchema,
  UpdateProjectSchema,
  CreateTaskSchema,
  TaskSchema,
  UpdateTaskSchema,
} from './project.dto.js'
import { ResponseSchema, errorResponse, successResponse, PaginatedResponseSchema, paginatedResponse } from '../../lib/response.js'
import { auth, type AuthVariables } from '../../lib/auth.js'

export const projectRoutes = new OpenAPIHono<{ Variables: AuthVariables }>()

projectRoutes.use('*', auth)

// --- Project Routes ---

projectRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: CreateProjectSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Project created',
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
    const data = c.req.valid('json')
    try {
      const project = await projectService.create(data)
      if (!project) throw new Error('Failed to create project')
      return c.json(successResponse(project, 'Project created'), 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create project'
      return c.json(errorResponse(message), 400)
    }
  }
)

projectRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      query: z.object({
        limit: z.coerce.number().min(1).max(100).default(10),
        offset: z.coerce.number().min(0).default(0),
        workspaceId: z.string().optional(),
      }),
    },
    responses: {
      200: {
        description: 'List projects',
        content: {
          'application/json': {
            schema: PaginatedResponseSchema(ProjectSchema),
          },
        },
      },
    },
  }),
  async (c) => {
    const { limit, offset, workspaceId } = c.req.valid('query')
    const { list, total } = await projectService.list(limit, offset, workspaceId)
    const current = Math.floor(offset / limit) + 1
    return c.json(paginatedResponse(list, current, limit, total))
  }
)

projectRoutes.openapi(
  createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string(),
      }),
    },
    responses: {
      200: {
        description: 'Project details',
        content: {
          'application/json': {
            schema: ResponseSchema(ProjectWithTasksSchema),
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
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
    const { id } = c.req.valid('param')
    const project = await projectService.findById(id)
    if (!project) {
      return c.json(errorResponse('Project not found'), 404)
    }
    return c.json(successResponse(project))
  }
)

projectRoutes.openapi(
  createRoute({
    method: 'patch',
    path: '/{id}',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string(),
      }),
      body: {
        content: {
          'application/json': {
            schema: UpdateProjectSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Project updated',
        content: {
          'application/json': {
            schema: ResponseSchema(ProjectWithTasksSchema),
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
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
    const { id } = c.req.valid('param')
    const data = c.req.valid('json')
    const project = await projectService.update(id, data)
    if (!project) {
      return c.json(errorResponse('Project not found'), 404)
    }
    return c.json(successResponse(project, 'Project updated'))
  }
)

// --- Task Routes ---

projectRoutes.openapi(
  createRoute({
    method: 'post',
    path: '/{id}/tasks',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string(),
      }),
      body: {
        content: {
          'application/json': {
            schema: CreateTaskSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Task created',
        content: {
          'application/json': {
            schema: ResponseSchema(TaskSchema),
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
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
    const { id } = c.req.valid('param')
    const data = c.req.valid('json')
    
    // Verify project exists
    const project = await projectService.findById(id)
    if (!project) {
      return c.json(errorResponse('Project not found'), 404)
    }

    const task = await projectService.createTask(id, data)
    if (!task) {
        return c.json(errorResponse('Failed to create task'), 400)
    }
    return c.json(successResponse(task, 'Task created'), 201)
  }
)

projectRoutes.openapi(
  createRoute({
    method: 'patch',
    path: '/tasks/{taskId}',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        taskId: z.string(),
      }),
      body: {
        content: {
          'application/json': {
            schema: UpdateTaskSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Task updated',
        content: {
          'application/json': {
            schema: ResponseSchema(TaskSchema),
          },
        },
      },
      404: {
        description: 'Task not found',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({})),
          },
        },
      },
    },
  }),
  async (c) => {
    const { taskId } = c.req.valid('param')
    const data = c.req.valid('json')
    
    const task = await projectService.updateTask(taskId, data)
    if (!task) {
      return c.json(errorResponse('Task not found'), 404)
    }
    return c.json(successResponse(task, 'Task updated'))
  }
)

projectRoutes.openapi(
  createRoute({
    method: 'delete',
    path: '/tasks/{taskId}',
    tags: ['Project'],
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        taskId: z.string(),
      }),
    },
    responses: {
      200: {
        description: 'Task deleted',
        content: {
          'application/json': {
            schema: ResponseSchema(z.object({ id: z.string() })),
          },
        },
      },
    },
  }),
  async (c) => {
    const { taskId } = c.req.valid('param')
    const result = await projectService.deleteTask(taskId)
    return c.json(successResponse(result, 'Task deleted'))
  }
)