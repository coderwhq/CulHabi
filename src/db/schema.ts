import { createId } from '@paralleldrive/cuid2'
import { relations, sql } from 'drizzle-orm'
import { index, integer, primaryKey, sqliteTable, text, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core'

export const getEnumValues = <T extends Record<string, string>>(obj: T) =>
  Object.values(obj) as [T[keyof T], ...T[keyof T][]]

export const GENDER_ENUM = {
  PREFER_NOT_TO_SAY: 'PREFER_NOT_TO_SAY',
  MALE: 'MALE',
  FEMALE: 'FEMALE',
} as const
export const RELATIONSHIP_TYPE_ENUM = {
  MOTHER: 'MOTHER',
  FATHER: 'FATHER',
} as const
export const PROJECT_CATEGORY_ENUM = {
  OTHER: 'OTHER',
  EDUCATION: 'EDUCATION',
  HEALTH: 'HEALTH',
  ENTERTAINMENT: 'ENTERTAINMENT',
} as const
export const PROJECT_STATUS_ENUM = {
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  ARCHIVED: 'ARCHIVED',
} as const
export const TASK_REPEAT_RULE_ENUM = {
  NONE: 'NONE',
  DAILY: 'DAILY',
  MON: 'MON',
  TUE: 'TUE',
  WED: 'WED',
  THU: 'THU',
  FRI: 'FRI',
  SAT: 'SAT',
  SUN: 'SUN',
} as const
export const TASK_STATUS_ENUM = {
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'DONE',
  ARCHIVED: 'ARCHIVED',
} as const
export const WORKSPACE_STATUS_ENUM = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const

export const File = sqliteTable('file',{
  id: text('id').primaryKey().$defaultFn(() => createId()),
  originalName: text('original_name').notNull(),
  storedName: text('stored_name').notNull().unique(),
  filePath: text('file_path').notNull().unique(),
  fileSize: integer('file_size').notNull(),
  mimeType: text('mime_type'),
})

export const User = sqliteTable('user', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name'),
  phone: text('phone').unique(),
  avatar: text('avatar'),
  password: text('password'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
})

export const Child = sqliteTable('child', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name').notNull(),
  birthDate: integer('birth_date', { mode: 'timestamp' }),
  gender: text('gender', { enum: getEnumValues(GENDER_ENUM) })
    .notNull()
    .default(GENDER_ENUM.PREFER_NOT_TO_SAY),
  profile: text('profile'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
})

export const ParentChild = sqliteTable('parent_child', {
  parentId: text('parent_id')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade' }),
  childId: text('child_id')
    .notNull()
    .references(() => Child.id, { onDelete: 'cascade' }),
  relationshipType: text('relationship_type', { enum: getEnumValues(RELATIONSHIP_TYPE_ENUM) })
    .notNull()
    .default(RELATIONSHIP_TYPE_ENUM.MOTHER),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, (table) => [
  primaryKey({ columns: [table.parentId, table.childId] }),
])

export const Project = sqliteTable('project', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => Workspace.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  category: text('category', { enum: getEnumValues(PROJECT_CATEGORY_ENUM) })
    .notNull()
    .default(PROJECT_CATEGORY_ENUM.OTHER),
  status: text('status', { enum: getEnumValues(PROJECT_STATUS_ENUM) })
    .notNull()
    .default(PROJECT_STATUS_ENUM.ACTIVE),
  startDate: integer('start_date', { mode: 'timestamp' }).notNull(),
  endDate: integer('end_date', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
})

export const Task = sqliteTable('task', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  projectId: text('project_id')
    .notNull()
    .references(() => Project.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  points: integer('points').notNull().default(0),
  scheduledDate: integer('scheduled_date', { mode: 'timestamp' }),
  repeatRule: text('repeat_rule', { enum: getEnumValues(TASK_REPEAT_RULE_ENUM) })
    .notNull()
    .default(TASK_REPEAT_RULE_ENUM.NONE),
  sortOrder: integer('sort_order').default(0),
  nextTaskId: text('next_task_id')
    .references((): AnySQLiteColumn => Task.id, { onDelete: 'set null' }),

  status: text('status', { enum: getEnumValues(TASK_STATUS_ENUM) })
    .notNull()
    .default(TASK_STATUS_ENUM.IN_PROGRESS),

  // 只有当 status === 'done' 时，这个字段才有值
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),

  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
})

export const Session = sqliteTable('session', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  sessionToken: text('session_token').notNull().unique(),
  userId: text('user_id')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade' }),
  expires: integer('expires', { mode: 'timestamp' }).notNull(),
})

export const Workspace = sqliteTable('workspace', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name').notNull(),
  description: text('description'),
  path: text('path').notNull().unique(),
  status: text('status', { enum: getEnumValues(WORKSPACE_STATUS_ENUM) })
    .notNull()
    .default(WORKSPACE_STATUS_ENUM.ACTIVE),
  childId: text('child_id')
    .notNull()
    .references(() => Child.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
})

export const AgentSession = sqliteTable('agent_session', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  sessionId: text('session_id').unique(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => Workspace.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => User.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  messages: text('messages', { mode: 'json' }).notNull(),
  bullJobId: text('bull_job_id').unique(),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
}, (table) => [
  index('agent_session_workspace_user_idx').on(table.workspaceId, table.userId),
  index('agent_session_created_at_idx').on(table.createdAt),
  index('agent_session_bull_job_id_idx').on(table.bullJobId),
  index('agent_session_session_id_idx').on(table.sessionId),
])

export const UserRelations = relations(User, ({ many }) => ({
  agentSessions: many(AgentSession),
  sessions: many(Session),
  children: many(ParentChild),
}))

export const ChildRelations = relations(Child, ({ many }) => ({
  parents: many(ParentChild),
  workspaces: many(Workspace),
}))

export const SessionRelations = relations(Session, ({ one }) => ({
  user: one(User, {
    fields: [Session.userId],
    references: [User.id],
  }),
}))

export const WorkspaceRelations = relations(Workspace, ({ one, many }) => ({
  child: one(Child, {
    fields: [Workspace.childId],
    references: [Child.id],
  }),
  agentSessions: many(AgentSession),
  projects: many(Project),
}))

export const AgentSessionRelations = relations(AgentSession, ({ one }) => ({
  user: one(User, {
    fields: [AgentSession.userId],
    references: [User.id],
  }),
  workspace: one(Workspace, {
    fields: [AgentSession.workspaceId],
    references: [Workspace.id],
  }),
}))

export const ParentChildRelations = relations(ParentChild, ({ one }) => ({
  parent: one(User, {
    fields: [ParentChild.parentId],
    references: [User.id],
  }),
  child: one(Child, {
    fields: [ParentChild.childId],
    references: [Child.id],
  }),
}))

export const ProjectRelations = relations(Project, ({ one, many }) => ({
  tasks: many(Task),
  workspace: one(Workspace, {
    fields: [Project.workspaceId],
    references: [Workspace.id],
  }),
}))

export const TaskRelations = relations(Task, ({ one }) => ({
  project: one(Project, {
    fields: [Task.projectId],
    references: [Project.id],
  }),
}))
