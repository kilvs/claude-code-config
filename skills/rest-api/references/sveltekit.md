# REST API in SvelteKit

Written for SvelteKit 3 with Drizzle, Valibot and Better Auth, the setup of the `sveltekit-app` skill.
All files are in `../examples/sveltekit/`, at the paths they have in a project.

| File | What it does |
|---|---|
| `src/lib/server/api/handler.ts` | `api(scope, run)`: login, limit, scope and errors. Every route uses it |
| `src/lib/server/api/problem.ts` | `throw new Problem('not-found')`, the one error format |
| `src/lib/server/api/auth.ts` | API keys and access tokens. `newApiKey()` makes a key |
| `src/lib/server/api/body.ts` | Reads and checks a JSON body |
| `src/lib/server/api/limit.ts`, `once.ts` | Rate limit, idempotency |
| `src/lib/server/tasks/tasks.ts` | The feature: schemas and queries. Copy this one per resource |
| `src/lib/server/db/api.schema.ts` | Tables |
| `src/routes/api/v1/` | The routes. They stay thin |
| `src/hooks.server.ts` | Request id, log line and CORS, and keeps the login cookie away from the API |
| `src/app.d.ts` | Adds `requestId` to `locals`. Merge it with yours |
| `../sveltekit-client/api-client.ts` | For the other case, an app that calls a separate API. Not part of the API |

## Set up

1. `npm i jose` (Valibot and Drizzle are already there).
2. Copy the files. Add `export * from './api.schema.ts';` to `schema.ts`, then generate and run the
   migration.
3. Add the settings to `src/env.ts`. `requiredAtRuntime` is a small helper from the `sveltekit-app`
   skill. Without that skill, use `v.pipe(v.string(), v.nonEmpty())`, and the build then needs the values
   too. No access tokens? Delete `fromToken`, the line in `authenticate` that calls it, the `jose` import
   and the last three settings.

   ```ts
   API_ALLOWED_ORIGINS: {
   	description: 'Websites that may call the API from a browser, separated by commas. Empty for none.',
   	schema: v.optional(v.string(), '')
   },
   API_RATE_LIMIT: {
   	description: 'Requests one key or user may make per minute.',
   	schema: v.optional(v.pipe(v.string(), v.toNumber(), v.integer(), v.minValue(1)), '300')
   },
   TOKEN_PUBLIC_KEY: { description: 'Ed25519 public key (PEM).', schema: requiredAtRuntime() },
   TOKEN_ISSUER: { description: 'Expected `iss`.', schema: requiredAtRuntime() },
   TOKEN_AUDIENCE: { description: 'Expected `aud`.', schema: requiredAtRuntime() }
   ```

4. Change `https://example.com/problems/` in `problem.ts` to your own address.
5. Merge `hooks.server.ts` with the one you have, do not replace it. Its login half is Better Auth's own.
6. Copy `openapi.yaml` and `contract.test.mjs`, rename, run.

A route is then this short:

```ts
export const GET = api('tasks:read', async ({ params }: RequestEvent, { ownerId }) =>
	json(await getTask(ownerId, params.id))
);

export const fallback = notAllowed('GET', 'PATCH', 'DELETE');
```

## Traps

| Trap | What to do |
|---|---|
| **A `DELETE` gets a plain 403**, "Cross-site DELETE form submissions are forbidden". SvelteKit refuses any `POST`, `PUT`, `PATCH` or `DELETE` with no content type or a form one, unless its `Origin` is the site itself. It runs before your hooks, so the answer has no CORS headers either. **It is off in `vite dev`**, so it first shows up in the built app | Callers always send `Content-Type: application/json`, even with no body. `openapi.yaml` says so. Do not switch the check off: it protects the site's forms. Test the built app |
| A wrong method answers 405 in plain text | `export const fallback = notAllowed(...)` in every API route |
| An unknown API address answers with the HTML error page | The `[...path]` route |
| `error(404)` in an API route answers in SvelteKit's format, or HTML | `throw new Problem(...)` inside `api()` |
| Better Auth lives at `/api/auth` | Keep the API under `/api/v1`, and the catch-all under it too |
| The login hook reads the session on every request | `hooks.server.ts` skips it for `/api/v1/` |
| `JSON.parse` keeps the last of a repeated field and says nothing | Harmless here, because the value kept is the one checked. Go refuses it |
| Drizzle's error message contains the query values, so user data lands in the log | `handler.ts` logs `error.cause` |
| A JavaScript date drops Postgres's microseconds, so paging loses rows | `precision: 3` on the column |
| A body over 512 KB stops at `BODY_SIZE_LIMIT` (adapter-node) | `body.ts` turns it into a 413. Raise the setting only for uploads |

## Better Auth's own plugins

Better Auth has an API key plugin (`@better-auth/api-key`), and plugins for bearer and JWT. Worth a
look when users manage their own keys in the app. Not tested here. The table in the example is small,
and a Go service can read it too.

## Calling a separate API from SvelteKit

Copy `examples/sveltekit-client/api-client.ts` to `src/lib/server/`, run `npm i jose`, and add `API_URL`,
`TOKEN_PRIVATE_KEY`, `TOKEN_ISSUER` and `TOKEN_AUDIENCE` to `src/env.ts`. Call it from `+page.server.ts`,
after the login check:

```ts
export const load: PageServerLoad = async () => {
	const user = requireUser();
	const response = await callApi(user.id, '/tasks');
	if (!response.ok) error(502, 'Tasks could not be loaded');
	return { tasks: (await response.json()).data };
};
```

- It signs a five-minute token with the user's id, and the API checks it with the public key. The API
  then applies its own ownership rules, so a mistake in the web app cannot show another user's data.
- Do not use one all-powerful API key plus a "user id" header. Whoever has that key is every user.
- The private key stays in SvelteKit. The API only gets the public one:

```bash
openssl genpkey -algorithm ed25519 -out token-private.pem
openssl pkey -in token-private.pem -pubout -out token-public.pem
```

- When the API is down, `callApi` throws. Catch it where the page can say something useful.
- With a login service that changes its keys, check tokens against its key address instead
  (`createRemoteJWKSet` in `jose`). Not tested here.
