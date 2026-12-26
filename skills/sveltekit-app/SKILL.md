---
name: sveltekit-app
description: "Build, extend, review or deploy a web app with Svelte 5 and SvelteKit, front end and back end: choosing the backend (SvelteKit's own server with Postgres, Drizzle and Better Auth, or a separate API, Supabase, PocketBase), project structure, load functions, form actions, runes, login and ownership checks, environment variables, tests, and hosting on AWS (ECS, Amplify). Written for SvelteKit 3, with a table of what changed since version 2. Use when starting or changing a Svelte or SvelteKit project, when a file is .svelte, .svelte.ts, +page.server.ts or hooks.server.ts, or when asked which backend or host suits a Svelte app."
---

## Changes

- 26 Dec 2026: new. Written from the SvelteKit 3 and Svelte docs (`sveltejs/kit` at 023ad0d,
  `sveltejs/svelte` at 2185d00, MIT), Svelte's official agent skills (`sveltejs/ai-tools` at
  0b1b4fc, MIT) and the AWS docs. The patterns here were run in a real app: SvelteKit 3.7.0,
  Svelte 5.63.0, Drizzle 0.45.4, Better Auth 1.7.32, Postgres 17. Not tested: a real AWS deploy
  and a Docker image build (its steps were run one by one in a clean folder).

# SvelteKit apps

## First, every time

1. **Read `package.json` for the `@sveltejs/kit` version.** SvelteKit 3 came out on 1 Oct 2026 and
   renamed a lot. Most tutorials, and most of what a model remembers, are version 2. On version 3
   read `references/kit3.md` before writing code. On version 2 follow the repo as it is and do not
   mix in version 3 names. Upgrading is its own task (`npx sv migrate sveltekit-3`).
2. **Look up what you are not sure of.** Do not write framework code from memory:
   `npx @sveltejs/mcp list-sections`, then `npx @sveltejs/mcp get-documentation "<section>"`.
3. **Follow the repo's own patterns** when it has them. The defaults below are for new projects.

| Read | When |
|---|---|
| `references/kit3.md` | The project is on SvelteKit 3, or is being upgraded |
| `references/backend.md` | Choosing a backend; database, login, permissions, jobs, uploads |
| `references/aws.md` | Hosting on AWS |
| `references/review.md` | Reviewing Svelte code, or checking your own before calling it done |

## The default stack

SvelteKit is the front end **and** the back end. One repo, one deploy, types shared end to end.

| Layer | Pick | Why |
|---|---|---|
| Server | SvelteKit's own: `+page.server.ts`, form actions, `+server.ts` | No second service or API to keep in step |
| Database | Postgres | Runs anywhere; plain SQL is always there |
| Queries, migrations | Drizzle | The only database add-on in the official Svelte CLI |
| Login | Better Auth | The only login add-on in the official CLI; users stay in your own database |
| Validation | Valibot (Zod is fine too) | One schema checks the form, the server and the env vars |
| Tests | Vitest and Playwright | Both official add-ons |

Pick something else only for a reason in `references/backend.md`. The common one: a phone app or
another company also needs the API.

**Remote functions stay off by default.** They are the newer way to call the server (`query`,
`form`, `command` in `*.remote.ts`) and will probably become the standard. The version 3 docs still
say experimental, "likely to contain bugs", and 6 of the last 20 SvelteKit security advisories were
in them (counted on GitHub, 26 Dec 2026). Use load functions and form actions. If a project opts in, every
remote function is a public URL: check the login and validate the input inside each one.

## Start a project

```sh
npx sv create my-app --template minimal --types ts --install npm \
  --add prettier eslint vitest="usages:unit,component" playwright="demo:no" \
  sveltekit-adapter="adapter:node" \
  drizzle="database:postgresql+client:postgres.js+docker:yes" \
  better-auth="demo:password"
```

Then, before any feature, in this order:

1. `npm install valibot`. The command above does not add it.
2. Put a real `DATABASE_URL` in `.env`. With Docker, `npm run db:start` gives you one. Any other local
   Postgres works too.
3. Replace `src/env.ts` and `src/lib/server/db/index.ts` with the versions in
   `references/backend.md`. As generated, the app cannot be built without real secrets and does not
   stop cleanly. Take the sample `task` table out of `schema.ts`.
4. `npm run check`, then `npm run auth:schema`, `npm run db:generate` and `npm run db:migrate`. Without
   the `check` first, `auth:schema` fails and leaves an empty schema behind.
5. Commit, then build the real sign-up and login pages with the **login limit** in
   `references/backend.md`, and remove the samples: `src/routes/demo` (an open sign-up form) with its
   import in `+layout.svelte`, `src/lib/vitest-examples`, `src/routes/page.svelte.e2e.ts`.
6. Browser tests: run `npx playwright install chromium` once and make the `test:e2e` script just
   `playwright test`. As generated it downloads three browsers on every run. In `playwright.config.ts`
   give `webServer` a fixed port and `env: { ORIGIN: 'http://localhost:<that port>' }`, or every form in
   the tests is refused.
7. Fill in `.env.example` (the `env-files` skill) and replace the generated README with one that says
   what the app is, how to run it and how to deploy it.
8. Turn on Svelte's own agent tools for the repo: `npx sv add ai-tools` (run by a person, it asks
   questions). It keeps itself current, so nothing from it is copied here.

## Structure

```
src/
  env.ts                    every environment variable, described and validated
  hooks.server.ts           reads the session, sets event.locals.user
  lib/
    components/             shared UI
    <feature>.schema.ts     validation, shared by the browser and the server
    server/                 never reaches the browser (SvelteKit enforces it)
      auth.ts  guard.ts
      db/                   client, schema, migrations output in /drizzle
      <feature>/            the queries and rules for one feature
  routes/
    (app)/                  pages that need a login
    (public)/               pages that do not
    healthz/+server.ts      for the host's health check
```

- **Routes stay thin.** A `+page.server.ts` checks the login, validates, calls one function in
  `lib/server/<feature>/` and returns. SQL and business rules live in that function. This is what
  makes a later move to a separate API possible.
- A component used by one route sits beside that route. Move it to `lib/components` on the second use.

## The core pattern

A page that reads and writes. Copy this shape.

```ts
// src/routes/(app)/notes/+page.server.ts
export const load: PageServerLoad = async () => {
	const user = requireUser();
	return { notes: await listNotes(user.id) };
};

export const actions: Actions = {
	create: async ({ request }) => {
		const user = requireUser();
		const values = Object.fromEntries(await request.formData());
		const result = v.safeParse(newNoteSchema, values);
		if (!result.success) {
			return fail(400, {
				title: typeof values.title === 'string' ? values.title : '',
				errors: v.flatten(result.issues).nested
			});
		}
		const created = await createNote(user.id, result.output);
		redirect(303, `/notes/${created.id}`);
	}
};
```

```svelte
<!-- src/routes/(app)/notes/+page.svelte -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<form method="POST" action="?/create" {@attach enhance()}>
	<label for="title">Title</label>
	<input
		id="title"
		name="title"
		value={form?.title ?? ''}
		aria-invalid={form?.errors?.title ? 'true' : undefined}
		aria-describedby="title-error"
	/>
	<p id="title-error" role="alert">{form?.errors?.title?.[0] ?? ''}</p>
	<button>Add note</button>
</form>

<ul>
	{#each data.notes as note (note.id)}
		<li>{note.title}</li>
	{:else}
		<li>No notes yet.</li>
	{/each}
</ul>
```

`{@attach enhance()}` needs SvelteKit 3.7.0. Before that it is `use:enhance`. The form also works
with JavaScript off, so do not replace it with a `fetch` call.

**Which tool for which job**

| Job | Use |
|---|---|
| Data for a page | `load` in `+page.server.ts` |
| Data from a public API, no secrets | `load` in `+page.ts` |
| A person submits something | Form action |
| A machine calls you: webhook, phone app, file download | `+server.ts` |
| Filters, sorting, page number, tabs | The URL (`?status=open`), read in `load` |
| Slow data that can arrive late | Return the promise from `load` without awaiting it |

## Rules that prevent real bugs

1. **Check the login in every `load` and every action**, first line. A guard in `+layout.server.ts`
   does not protect the pages under it. Tested signed out, on 3.7.0: the page redirected to the login,
   but its form action still ran, and one extra URL parameter on the page's data address returned the
   private data.
2. **Check ownership in the query, not after it.** Every query takes the user's id
   (`getNote(userId, noteId)`). Someone else's record is a 404.
3. **Never keep user data in a module-level variable on the server.** One server handles everyone, so
   one user sees another's data. Use `event.locals`, the database, or context in components.
4. **Validate everything from outside** on the server: forms, URL parameters, webhooks. Browser
   checks are only for convenience.
5. **Return only the fields the page needs.** Everything `load` returns is readable in the browser.
6. **`{@html}` only on content you sanitised.** It is the usual way script injection gets in.
7. **Independent queries run together** with `Promise.all`. Avoid `await parent()` unless you need
   its data.

## Svelte 5 in short

- `$state` only for values that change on screen. `$state.raw` for big data that is replaced whole.
- **`$derived` for anything worked out from something else**, including from `data` and other props.
  A plain `const x = data.title` goes stale: SvelteKit reuses the page component between two pages
  of the same route.
- **`$effect` is the last resort.** Never set state in one. Reactions to a click go in the click
  handler. If it opens something (timer, socket), return a cleanup.
- Key every `{#each}` with a real id, never the index.
- `onclick`, not `on:click`. `$props()`, not `export let`. Snippets, not slots. `{@attach}`, not
  `use:`. Classes with `$state` fields or context, not stores.
- Shared state in the browser: `createContext`, not a module variable.

## Front end

- Real HTML first: links for navigation, buttons for actions, a `<label>` for every input.
- Every screen that loads or lists data has four states: loading, empty, error, full.
  `+error.svelte` in each main section.
- Scoped `<style>` and CSS variables as design tokens. Tailwind only if the project already uses it
  or the brief asks.
- Use `resolve()` from `$app/paths` for internal links. The folder group is part of the route:
  `resolve('/(app)/notes')`. Put a query inside it: ``resolve(`/(app)/notes?status=${status}`)``.
- Use `<enhanced:img>` for local images.
- A link typed in by a person must start with `http://` or `https://`. Check it with a pattern in the
  schema, because `v.url()` accepts `javascript:` addresses, which run code when clicked.
- Visual quality comes from the design skills (`design-craft-check`), not from this one.

## Before calling it done

```sh
npm run check && npm run lint && npm test && npm run build
npx @sveltejs/mcp svelte-autofixer ./src/routes/path/+page.svelte   # each changed .svelte file
```

1. Run the build **with no `.env` present**. It must pass. The host builds it that way.
2. Start it with `node --env-file=.env build` (plain `node build` does not read `.env`), with `ORIGIN`
   matching the port, and use the feature in a browser. Not only in `npm run dev`.
3. Sign in as a second user and open the first user's record. It must be a 404.
4. Submit the form empty, and once with JavaScript off. Type a wrong password six times: it must stop
   you.
5. Go through `references/review.md`.

## Lessons

| Date | What happened | Rule |
|---|---|---|
| 26 Dec 2026 | The generated app threw `DATABASE_URL is not set`, then Better Auth refused to load, during `npm run build` with no secrets | Validate in `env.ts`, required at runtime and optional while building |
| 26 Dec 2026 | The server ignored the stop signal: open database connections kept it alive past 12 seconds | Close the database on `sveltekit:shutdown` |
| 26 Dec 2026 | `npm run lint` failed on every file straight after an install: `File '$app/tsconfig' not found` | `npm run check` first. It generates the types lint needs. CI too |
| 26 Dec 2026 | A login form that called `auth.api.signInEmail()` allowed endless password guesses | Send it through the handler (`postToAuth` in `backend.md`) |
| 26 Dec 2026 | Behind an HTTPS proxy every form failed with 403 until `ORIGIN` matched the public URL | Set `ORIGIN` on every host |
