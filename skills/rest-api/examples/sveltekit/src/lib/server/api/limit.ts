import { sql } from 'drizzle-orm';
import { API_RATE_LIMIT } from '$app/env/private';
import { db } from '#lib/server/db/index.ts';
import { Problem } from './problem.ts';

const WINDOW = 60; // seconds

/** Counts one request. The count lives in Postgres, so it holds with several servers running. */
export async function spend(limitId: string): Promise<Record<string, string>> {
	const [{ used, reset_in: resetIn }] = await db.execute<{ used: number; reset_in: number }>(sql`
		insert into rate_limits as r (key, window_start, count)
		values (${limitId}, to_timestamp(floor(extract(epoch from now()) / ${WINDOW}::int) * ${WINDOW}::int), 1)
		on conflict (key) do update set
			count = case when r.window_start = excluded.window_start then r.count + 1 else 1 end,
			window_start = excluded.window_start
		returning count as used,
			greatest(1, ceil(extract(epoch from window_start) + ${WINDOW}::int - extract(epoch from now())))::int as reset_in`);

	const headers = {
		'ratelimit-policy': `"default";q=${API_RATE_LIMIT};w=${WINDOW}`,
		ratelimit: `"default";a=${Math.max(0, API_RATE_LIMIT - used)};w=${resetIn}`
	};
	if (used > API_RATE_LIMIT) {
		throw new Problem('rate-limited', {
			detail: `Try again in ${resetIn} seconds.`,
			headers: { ...headers, 'retry-after': String(resetIn) }
		});
	}
	return headers;
}
