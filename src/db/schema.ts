import { relations, sql } from 'drizzle-orm'
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'

export const file = sqliteTable(
  'file',
  {
    id: text('id').primaryKey().$defaultFn(() => createId()),
    originalName: text('original_name').notNull(),
    storedName: text('stored_name').notNull().unique(),
    filePath: text('file_path').notNull().unique(),
    fileSize: integer('file_size').notNull(),
    mimeType: text('mime_type'),
  }
)

export type File = typeof file.$inferSelect
export type NewFile = typeof file.$inferInsert

export const users = sqliteTable('users', {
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

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert

export const children = sqliteTable('children', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name').notNull(),
  birthDate: integer('birth_date', { mode: 'timestamp' }),
  gender: text('gender', { enum: ['MALE', 'FEMALE', 'PREFER_NOT_TO_SAY'] }).notNull(),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
})

export type Child = typeof children.$inferSelect
export type NewChild = typeof children.$inferInsert

export const parentChildren = sqliteTable('parent_children', {
  parentId: text('parent_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  childId: text('child_id')
    .notNull()
    .references(() => children.id, { onDelete: 'cascade' }),
  relationshipType: text('relationship_type', { enum: ['MOTHER', 'FATHER'] }),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, (table) => [
  primaryKey({ columns: [table.parentId, table.childId] }),
])

export type ParentChild = typeof parentChildren.$inferSelect
export type NewParentChild = typeof parentChildren.$inferInsert

export const usersRelations = relations(users, ({ many }) => ({
  children: many(parentChildren),
}))

export const childrenRelations = relations(children, ({ one, many }) => ({
  creator: one(users, {
    fields: [children.createdBy],
    references: [users.id],
  }),
  parents: many(parentChildren),
}))

export const parentChildrenRelations = relations(parentChildren, ({ one }) => ({
  parent: one(users, {
    fields: [parentChildren.parentId],
    references: [users.id],
  }),
  child: one(children, {
    fields: [parentChildren.childId],
    references: [children.id],
  }),
}))
