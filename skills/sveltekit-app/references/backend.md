# The backend for a SvelteKit app

## Which one

**Default: SvelteKit's own server, with Postgres, Drizzle and Better Auth.** Drizzle and Better Auth
are the only database and login add-ons in the official Svelte CLI (checked 26 Dec 2026).

| Choose | When | Cost of choosing it |
|---|---|---|
| **SvelteKit server + Postgres** | Almost always: one web app, its data, its users | None extra |
| **SvelteKit + a separate API** (Go, Python, Laravel and so on) | A phone app or another company needs the same API, a backend already exists, or the work is heavy and long | Two deploys, a contract to keep in step, login across two services |
| **Supabase** | You want hosted login, file storage and realtime on day one | Permissions move into database policies, which are easy to get wrong; usage pricing |
| **PocketBase** | A small internal tool on one server | SQLite on one machine; not at 1.0, so upgrades can break. It left GitHub in Oct 2026 for its own host, so old links are stale |
| **Convex** | Live collaboration is the product | No SQL; hard to leave |

Start with the default even if a separate API is likely later. Keep rules and queries in
`lib/server/<feature>/`, and moving them behind an API is then a small job.

**With a separate API:** run SvelteKit with the Node adapter and call the API from `+page.server.ts`,
never straight from the browser. The API address and token stay private, there is no CORS, and pages
still render on the server. The API must check permissions itself.
Design, build and test it with the `rest-api` skill, on any stack. Its `api-client.ts` example calls the API
as the signed-in user. A browser-only app (SPA) served by
the API works too, but loads slower and is worse for search. Fine for a tool behind a login. For that:
`adapter-static` with `fallback: '200.html'`, `export const ssr = false` in the root `+layout.ts`, and the
API server sends `200.html` for any page address it does not know. Tested with a Go server, 26 Dec 2026.

## Environment variables

`src/env.ts`. Required when the app runs, optional while it builds, so an image never needs secrets.

```ts
import { defineEnvVars } from '@sveltejs/kit/env';
import { building } from '$app/env';
import * as v from 'valibot';

/**
 * Required to run the app, not to build it, so a container image can be built without secrets.
 * `buildValue` only satisfies libraries that check their config on import. It is never used at runtime.
 */
const requiredAtRuntime = (buildValue = '') =>
	building
		? v.optional(v.string(), buildValue)
		: v.pipe(v.string(), v.nonEmpty('is required, see .env.example'));

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Postgres connection string.', schema: requiredAtRuntime() },
	ORIGIN: { description: 'Public URL of the app, no trailing slash.', schema: requiredAtRuntime() },
	BETTER_AUTH_SECRET: {
		description: 'Signs sessions. 32+ random characters.',
		schema: requiredAtRuntime('build-only-placeholder-not-a-secret')
	}
});
```

A missing value now stops the app at startup with a list of what is missing. Every variable also goes
in `.env.example`.

## Database

```ts
// src/lib/server/db/index.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';
import { DATABASE_URL } from '$app/env/private';

const client = postgres(DATABASE_URL, { max: 10 });

export const db = drizzle(client, { schema });

// Open connections keep Node alive after SIGTERM, so deploys would wait for a forced kill.
process.on('sveltekit:shutdown', () => {
	void client.end({ timeout: 5 });
});
```

- **Connections add up:** pool size times the number of running copies must stay under the database's
  limit. Choose `max` with that in mind.
- Owner columns: `notNull()`, a foreign key with a chosen `onDelete`, and an index.
- Times are `timestamp('...', { withTimezone: true })`. Money is whole cents or `numeric`, never a float.
- Several writes that belong together go in `db.transaction()`.
- Always `limit` a list. Page it through the URL.
- Drizzle 0.45 is current and 1.0 is at release candidate. Expect one upgrade, and do not start on
  the candidate for client work.

**Migrations**

| Command | Where |
|---|---|
| `npm run db:push` | Throwaway local database only |
| `npm run db:generate` | After every schema change. Read the SQL, commit it |
| `npm run db:migrate` | Local, or any database you can reach |
| `node scripts/migrate.mjs` | Production, once per release, before the new version takes traffic |

```js
// scripts/migrate.mjs. Needs drizzle-orm and postgres in "dependencies", not "devDependencies".
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const client = postgres(url, { max: 1 });
try {
	await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
	console.log('migrations applied');
} finally {
	await client.end();
}
```

Add `"scripts"` to `include` in `tsconfig.json`, or `npm run lint` fails on this file.

During a release the old and new versions run side by side, so a migration must suit both. To rename
or drop a column: add the new one, release code that uses it, then remove the old one in a later
release. Do not run migrations from app startup: several copies start at once.

## Login and permissions

The generated `hooks.server.ts` fills `event.locals.user`. Add one guard and use it everywhere:

```ts
// src/lib/server/guard.ts
import { redirect } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';

/** Call first in every load and action that needs a login. Returns the user. */
export function requireUser() {
	const { locals } = getRequestEvent();
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}
```

For a JSON endpoint use `error(401)` instead of a redirect. For roles, add `requireRole('admin')`
beside it.

Ownership goes in the query, so a caller cannot forget it:

```ts
// src/lib/server/notes/notes.ts
export async function getNote(ownerId: string, id: string) {
	const [found] = await db
		.select()
		.from(note)
		.where(and(eq(note.id, id), eq(note.ownerId, ownerId)));
	return found; // undefined becomes a 404, the same answer as "does not exist"
}
```

Check that an id from the URL is a valid UUID before querying, or Postgres throws and the visitor gets
a 500 instead of a 404.

**Before real users**, set these on the Better Auth config. They are not on in the generated app:

- `requireEmailVerification: true`, with a real mail sender, and password reset.
- If only invited people may join, turn off public sign-up.
- The login limit below.
- **Keep it updated.** Better Auth had several account-takeover fixes in 2026. Run `npm audit` on
  every release.

### Login limit

**`auth.api.signInEmail()` in a form action has no limit on wrong passwords.** Better Auth only counts
requests that go through its handler, and by default only when `NODE_ENV` is `production`. Three small
pieces fix it. Tested with repeated and parallel guesses, faked address headers, and behind a proxy.

```ts
// src/lib/server/auth.ts, inside betterAuth({ ... })
// Counted in the database, so the limit holds when several copies of the app run.
rateLimit: {
	enabled: true,
	storage: 'database',
	customRules: { '/sign-in/email': { window: 60, max: 5 } }
},
// hooks.server.ts sets this header on every request, so a visitor cannot fake it.
advanced: { ipAddress: { ipAddressHeaders: ['x-client-ip'] } },
```

```ts
// src/hooks.server.ts, first line of handle
// Overwrites whatever the visitor sent. Better Auth limits login attempts per address.
if (!building) event.request.headers.set('x-client-ip', event.getClientAddress());
```

```ts
// src/lib/server/auth-form.ts
import { parseSetCookieHeader, toCookieOptions } from 'better-auth/cookies';
import { getRequestEvent } from '$app/server';
import { ORIGIN } from '$app/env/private';
import { auth } from '#lib/server/auth.ts';

/**
 * Sends a form's values to a Better Auth endpoint, for use in form actions.
 * `auth.api.signInEmail()` skips the rate limit, so a login form that uses it allows endless
 * password guesses. The handler applies the limit, and answers 429 when it is reached.
 */
export async function postToAuth(
	path: '/sign-in/email' | '/sign-up/email',
	body: Record<string, string>
) {
	const { request, cookies } = getRequestEvent();
	const headers = new Headers(request.headers);
	headers.set('content-type', 'application/json');
	headers.delete('content-length');

	const response = await auth.handler(
		new Request(`${ORIGIN}/api/auth${path}`, {
			method: 'POST',
			headers,
			body: JSON.stringify(body)
		})
	);

	const setCookie = response.headers.get('set-cookie');
	if (setCookie) {
		for (const [name, cookie] of parseSetCookieHeader(setCookie)) {
			cookies.set(name, cookie.value, { ...toCookieOptions(cookie), path: cookie.path ?? '/' });
		}
	}
	return response;
}
```

In the login action, validate, call `postToAuth('/sign-in/email', result.output)`, then answer 429 with
"Too many attempts. Wait a minute and try again.", any other failure with "Wrong email or password." and
500 or above with an error page.

- It needs a `rate_limit` table: run `auth:schema`, then a migration.
- `getClientAddress()` is only right behind a load balancer when `ADDRESS_HEADER` and `XFF_DEPTH` are
  set (`aws.md`). Without them all visitors share one limit, and one attacker locks everyone out.
- The limit is per address. It slows guessing down. It does not replace long passwords or a second step.

## Work that is not a page view

- **Webhooks:** `+server.ts`. Verify the signature on the raw body (`await request.text()`) before
  parsing it. Store the event id so a repeat does nothing. Answer fast, then do the work in a job.
- **Scheduled or slow work:** a separate process that shares `lib/server` code, or a script started by
  the host's scheduler. Not `setInterval` in the web app: with two copies it runs twice, and every
  deploy kills it.
- **Queue:** start with a jobs table in Postgres or `pg-boss`. Add another service only when that
  hurts.
- **File uploads:** the browser uploads straight to storage with a short-lived signed URL made on the
  server after checking type, size and login. The Node adapter refuses bodies over 512 KB unless
  `BODY_SIZE_LIMIT` is raised.

## Errors and logs

- `error(404, 'Note not found')` for expected cases, with words a person can read. Let the unexpected
  ones throw.
- `handleError` in `hooks.server.ts` logs one line of JSON with an id and shows only that id to the
  visitor. On version 3 it also gets the expected errors, so skip those below 500.
- Never log passwords, tokens or whole form bodies.

## Tests, in order of value

1. **Permissions:** user B cannot read, change or delete user A's record. One test per feature.
2. **The feature functions** in `lib/server/`, against a real local Postgres, not a mock.
3. **Schemas:** the inputs that must be refused.
4. **One Playwright test per main journey:** sign in, do the thing, see the result.
