import { relations, sql } from 'drizzle-orm'
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'

export const File = sqliteTable(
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
  gender: text('gender', { enum: ['MALE', 'FEMALE', 'PREFER_NOT_TO_SAY'] }).notNull(),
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
  relationshipType: text('relationship_type', { enum: ['MOTHER', 'FATHER'] }),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
}, (table) => [
  primaryKey({ columns: [table.parentId, table.childId] }),
])

export const userRelations = relations(User, ({ many }) => ({
  children: many(ParentChild),
}))

export const childRelations = relations(Child, ({ one, many }) => ({
  creator: one(User, {
    fields: [Child.createdBy],
    references: [User.id],
  }),
  parents: many(ParentChild),
}))

export const parentChildRelations = relations(ParentChild, ({ one }) => ({
  parent: one(User, {
    fields: [ParentChild.parentId],
    references: [User.id],
  }),
  child: one(Child, {
    fields: [ParentChild.childId],
    references: [Child.id],
  }),
}))
