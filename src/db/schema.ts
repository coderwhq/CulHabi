import { createId } from '@paralleldrive/cuid2'
import { relations, sql } from 'drizzle-orm'
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const GENDER_ENUM = ['PREFER_NOT_TO_SAY', 'MALE', 'FEMALE'] as const
export const RELATIONSHIP_TYPE_ENUM = ['MOTHER', 'FATHER'] as const
export const PROJECT_CATEGORY_ENUM = ['OTHER', 'EDUCATION', 'HEALTH', 'ENTERTAINMENT'] as const
export const PROJECT_STATUS_ENUM = ['DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED'] as const
export const TASK_REPEAT_RULE_ENUM = ['DAILY', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const
export const TASK_STATUS_ENUM = ['TODO', 'IN_PROGRESS', 'DONE', 'ARCHIVED'] as const;

export type Gender = (typeof GENDER_ENUM)[number]
export type RelationshipType = (typeof RELATIONSHIP_TYPE_ENUM)[number]
export type ProjectCategory = (typeof PROJECT_CATEGORY_ENUM)[number]
export type ProjectStatus = (typeof PROJECT_STATUS_ENUM)[number]
export type TaskRepeatRule = (typeof TASK_REPEAT_RULE_ENUM)[number]
export type TaskStatus = (typeof TASK_STATUS_ENUM)[number]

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
  gender: text('gender', { enum: GENDER_ENUM })
    .notNull()
    .default('PREFER_NOT_TO_SAY'),
  createdBy: text('created_by')
    .notNull()
    .references(() => User.id),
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
  relationshipType: text('relationship_type', { enum: RELATIONSHIP_TYPE_ENUM })
    .notNull()
    .default(RELATIONSHIP_TYPE_ENUM[0]),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, (table) => [
  primaryKey({ columns: [table.parentId, table.childId] }),
])

export const Project = sqliteTable('project', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  title: text('title').notNull(),
  description: text('description'),
  category: text('category', { enum: PROJECT_CATEGORY_ENUM })
    .notNull()
    .default('OTHER'),
  status: text('status', { enum: PROJECT_STATUS_ENUM })
    .notNull()
    .default('DRAFT'),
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
  dueTime: text('due_time'),
  repeatRule: text('repeat_rule', { enum: TASK_REPEAT_RULE_ENUM })
    .notNull()
    .default('DAILY'),
  sortOrder: integer('sort_order').default(0),

  status: text('status', { enum: TASK_STATUS_ENUM })
    .notNull()
    .default('TODO'), 

  // 只有当 status === 'done' 时，这个字段才有值
  completedAt: integer('completed_at', { mode: 'timestamp' }),

  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
})

export const UserRelations = relations(User, ({ many }) => ({
  children: many(ParentChild),
}))

export const ChildRelations = relations(Child, ({ one, many }) => ({
  creator: one(User, {
    fields: [Child.createdBy],
    references: [User.id],
  }),
  parents: many(ParentChild),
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
}))

export const TaskRelations = relations(Task, ({ one }) => ({
  project: one(Project, {
    fields: [Task.projectId],
    references: [Project.id],
  }),
}))
