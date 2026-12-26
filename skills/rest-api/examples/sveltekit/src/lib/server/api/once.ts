import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { idempotencyKey } from '#lib/server/db/schema.ts';
import type { Caller } from './auth.ts';
import { Problem } from './problem.ts';

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Created = { location: string; value: unknown };

/**
 * Runs `work` and saves its answer in the same transaction. A repeat with the same
 * Idempotency-Key waits for the first one to finish, then gets the saved answer.
 */
export async function once(
	request: Request,
	caller: Caller,
	raw: string,
	work: (tx: Transaction) => Promise<Created>
): Promise<Response> {
	const key = request.headers.get('idempotency-key')?.replace(/^"|"$/g, '');
	if (key !== undefined && !/^[\x20-\x7e]{1,255}$/.test(key)) {
		throw new Problem('invalid-request', {
			detail: 'Idempotency-Key must be 1 to 255 plain characters.'
		});
	}
	return db.transaction(async (tx) => {
		if (key === undefined) {
			const { location, value } = await work(tx);
			return created(201, location, JSON.stringify(value));
		}

		const fingerprint = createHash('sha256')
			.update(`${request.method} ${new URL(request.url).pathname}\n${raw}`)
			.digest('hex');
		const thisKey = and(eq(idempotencyKey.ownerId, caller.ownerId), eq(idempotencyKey.key, key));
		const claimed = await tx
			.insert(idempotencyKey)
			.values({ ownerId: caller.ownerId, key, fingerprint })
			.onConflictDoUpdate({
				target: [idempotencyKey.ownerId, idempotencyKey.key],
				set: { fingerprint, createdAt: sql`now()` },
				setWhere: sql`${idempotencyKey.createdAt} < now() - interval '24 hours'`
			})
			.returning({ key: idempotencyKey.key });

		if (claimed.length === 0) {
			const [saved] = await tx.select().from(idempotencyKey).where(thisKey);
			if (saved.fingerprint !== fingerprint) throw new Problem('idempotency-key-reused');
			return created(saved.status!, saved.location!, saved.body!);
		}

		const { location, value } = await work(tx);
		const body = JSON.stringify(value);
		await tx.update(idempotencyKey).set({ status: 201, location, body }).where(thisKey);
		return created(201, location, body);
	});
}

const created = (status: number, location: string, body: string) =>
	new Response(body, { status, headers: { location, 'content-type': 'application/json' } });
