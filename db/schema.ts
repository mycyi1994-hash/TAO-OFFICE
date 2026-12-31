import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
export const offices = sqliteTable('offices', {
  owner: text('owner').primaryKey(),
  revision: integer('revision').notNull(),
  payload: text('payload').notNull(),
  modified: integer('modified').notNull(),
})
export const spending = sqliteTable('calls', {
  bucket: text('bucket').primaryKey(),
  requests: integer('requests').notNull(),
})
