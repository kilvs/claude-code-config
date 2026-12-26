import { and, desc, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import type { Transaction } from '#lib/server/api/once.ts';
import { Problem } from '#lib/server/api/problem.ts';
import { db } from '#lib/server/db/index.ts';
import { task } from '#lib/server/db/schema.ts';

const Title = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty('must not be empty'),
	v.maxCodePoints(200, 'must be 200 characters or fewer'), // counts an emoji as one, like OpenAPI does
	// Postgres refuses a null byte with an error, which would be a 500
	v.regex(/^\P{Cc}*$/u, 'must not contain control characters')
);
const Status = v.picklist(['open', 'done'], 'must be open or done');

// strictObject refuses fields that are not listed, such as ownerId
export const NewTask = v.strictObject({ title: Title });
export const TaskChanges = v.pipe(
	v.strictObject({ title: v.optional(Title), status: v.optional(Status) }),
	v.check((changes) => Object.keys(changes).length > 0, 'send at least one field to change')
);

/** What callers see. Columns such as ownerId stay out because they are not listed here. */
const visible = {
	id: task.id,
	title: task.title,
	status: task.status,
	createdAt: task.createdAt
};

/** The owner is part of the query, so someone else's task and a missing one look the same: 404. */
const owned = (ownerId: string, id: string) => {
	if (!v.is(v.pipe(v.string(), v.uuid()), id)) throw new Problem('not-found');
	return and(eq(task.id, id), eq(task.ownerId, ownerId));
};

function found<Row>(rows: Row[]): Row {
	if (rows.length === 0) throw new Problem('not-found');
	return rows[0];
}

const ListOptions = v.object({
	limit: v.optional(
		v.pipe(v.string(), v.regex(/^\d{1,3}$/), v.toNumber(), v.minValue(1), v.maxValue(100)),
		'20'
	),
	status: v.optional(Status),
	cursor: v.optional(
		v.pipe(
			v.string(),
			v.rawTransform(({ dataset, addIssue, NEVER }) => {
				try {
					return JSON.parse(Buffer.from(dataset.value, 'base64url').toString()) as unknown;
				} catch {
					addIssue({ message: 'is not valid' });
					return NEVER;
				}
			}),
			// a number in a fixed range: a date as text can look right and still be refused by Postgres
			v.object({
				t: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(253_402_300_799_999)),
				id: v.pipe(v.string(), v.uuid())
			})
		)
	)
});

export async function listTasks(ownerId: string, query: URLSearchParams) {
	if (new Set(query.keys()).size !== query.size) {
		throw new Problem('invalid-request', { detail: 'Send each option once.' });
	}
	const options = v.safeParse(ListOptions, Object.fromEntries(query));
	if (!options.success) {
		const name = v.getDotPath(options.issues[0])?.split('.')[0];
		throw new Problem('invalid-request', { detail: `${name} is not valid.` });
	}
	const { limit, status, cursor } = options.output;

	const rows = await db
		.select(visible)
		.from(task)
		.where(
			and(
				eq(task.ownerId, ownerId),
				status && eq(task.status, status),
				cursor &&
					sql`(${task.createdAt}, ${task.id}) < (${new Date(cursor.t).toISOString()}::timestamptz, ${cursor.id}::uuid)`
			)
		)
		.orderBy(desc(task.createdAt), desc(task.id))
		.limit(limit + 1); // one extra row shows whether there is a next page

	const data = rows.slice(0, limit);
	const last = data.at(-1);
	const nextCursor =
		rows.length > limit && last
			? Buffer.from(JSON.stringify({ t: last.createdAt.getTime(), id: last.id })).toString(
					'base64url'
				)
			: null;
	return { data, nextCursor };
}

export const getTask = async (ownerId: string, id: string) =>
	found(await db.select(visible).from(task).where(owned(ownerId, id)));

export const createTask = async (
	tx: Transaction,
	ownerId: string,
	input: v.InferOutput<typeof NewTask>
) =>
	found(
		await tx
			.insert(task)
			.values({ ownerId, ...input })
			.returning(visible)
	);

export const updateTask = async (
	ownerId: string,
	id: string,
	changes: v.InferOutput<typeof TaskChanges>
) => found(await db.update(task).set(changes).where(owned(ownerId, id)).returning(visible));

export const deleteTask = async (ownerId: string, id: string) =>
	found(await db.delete(task).where(owned(ownerId, id)).returning({ id: task.id }));
