# Reviewing Svelte and SvelteKit code

For a code reviewer, or for checking your own work. Read `kit3.md` first if the project is on
version 3, or correct code will look wrong.

Run these and quote the output instead of restating it: `npm run check`, `npm run lint`,
`npx @sveltejs/mcp svelte-autofixer <file>` on each changed `.svelte` file. The autofixer catches old
syntax, missing `{#each}` keys and state set inside `$effect`. It stops at the first legacy-syntax
error, so fix that and run it again. The list below is what the tools do **not** catch.

## Must fix

| Look for | Why it is serious | Fix |
|---|---|---|
| A `load`, action or `+server.ts` for private data with no login check in it | A guard in `+layout.server.ts` does not cover it. Actions run before any layout load, and a visitor can ask for the page's data (`__data.json`) with the layout skipped | `requireUser()` as the first line |
| A record fetched or changed by `params.id` alone | Any signed-in user can open anyone's record by changing the URL | Put the owner in the `where` |
| A path check such as `url.pathname.startsWith('/admin')` | `/%61dmin` gets past it | Match on `event.route.id` |
| `let currentUser` or a cache of user data at module level in server code | Shared by every visitor | `event.locals` or the database |
| `load` returning whole database rows | Password hashes, emails and internal notes are readable in the page source | Select the columns |
| `{@html value}` where a person can influence `value` | Script injection | Sanitise on the server, or render as text |
| Form data used without a schema | Wrong types reach the database; extra fields can overwrite columns such as `role` | Validate, then use only the validated output |
| A remote function with no login check or with `'unchecked'` | It is a public URL | Check and validate inside it |
| A login or sign-up action that calls `auth.api.signInEmail()` or `signUpEmail()` | Better Auth's limit is skipped, so passwords can be guessed without end | `postToAuth` in `backend.md` |
| `href={...}` with an address a person typed in | `javascript:` addresses run code when clicked, and `v.url()` accepts them | Allow only `http://` and `https://` in the schema |
| A redirect to a URL taken from the query string | Phishing links on your domain | Allow only paths that start with a single `/` |
| `try { ... redirect() } catch` | `redirect()` and `error()` work by throwing, so the catch swallows them | Move them outside the `try` |

## Should fix

- **A value worked out from `data` or a prop without `$derived`.** It goes stale when moving between
  two pages of the same route (`/blog/a` to `/blog/b`).
- **`$effect` used to fetch data, copy a prop or work out a value.** Use `load`, `$derived` or the
  event handler.
- **`$effect` or `onMount` that opens a timer, listener or socket with no cleanup.**
- **State read after an `await` inside `$effect`.** It is not tracked, so the effect will not rerun.
- **`await` one after another in `load`** for queries that do not need each other. Use `Promise.all`.
- **`await parent()` where the parent's data is not used.** It makes the page wait for the layout.
- **A `fetch` from the browser where a form action would do.** It loses the no-JavaScript case, the
  built-in refresh and the CSRF check.
- **SQL or business rules inside `+page.server.ts`.** Move them to `lib/server/<feature>/`.
- **No empty or error state** on a screen that lists data.
- **An environment variable missing from `src/env.ts` or `.env.example`.**
- **`db:push` in a deploy script.** It changes tables with no migration to review or roll back.

## Not a finding

- `#lib/...` imports with `.ts` on the end, `$app/env/private`, no `svelte.config.js`,
  `{@attach enhance()}`, `Response.json()`. All correct on version 3.
- `redirect()` and `error()` without `throw` or `return`.
- `let { data } = $props()` with `let`. That is the normal form.
- Assigning to a `$derived`. Allowed in current Svelte 5.
- A form action with no CSRF token. SvelteKit checks the origin itself.
- `event.locals.user` read without another database call. The hook already loaded it.
