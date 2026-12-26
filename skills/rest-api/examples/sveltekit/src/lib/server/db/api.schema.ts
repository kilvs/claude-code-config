import { index, integer, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const task = pgTable(
	'tasks',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		ownerId: text('owner_id').notNull(),
		title: text('title').notNull(),
		status: text('status', { enum: ['open', 'done'] })
			.notNull()
			.default('open'),
		// precision 3: a JavaScript Date holds milliseconds, and page cursors must match the column exactly
		createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow()
	},
	(table) => [index('tasks_page_idx').on(table.ownerId, table.createdAt.desc(), table.id.desc())]
);

export const apiKey = pgTable('api_keys', {
	id: uuid('id').primaryKey().defaultRandom(),
	ownerId: text('owner_id').notNull(),
	name: text('name').notNull(),
	hash: text('hash').notNull().unique(),
	scopes: text('scopes').array().notNull(),
	expiresAt: timestamp('expires_at', { withTimezone: true }),
	revokedAt: timestamp('revoked_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const idempotencyKey = pgTable(
	'idempotency_keys',
	{
		ownerId: text('owner_id').notNull(),
		key: text('key').notNull(),
		fingerprint: text('fingerprint').notNull(),
		status: integer('status'),
		location: text('location'),
		body: text('body'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		primaryKey({ columns: [table.ownerId, table.key] }),
		index('idempotency_keys_age_idx').on(table.createdAt)
	]
);

export const rateLimitCount = pgTable('rate_limits', {
	key: text('key').primaryKey(),
	windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
	count: integer('count').notNull()
});
