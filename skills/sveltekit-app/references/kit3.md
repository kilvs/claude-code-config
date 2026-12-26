# SvelteKit 3: what changed

Released 1 Oct 2026. Source: the official migration guide
(https://svelte.dev/docs/kit/migrating-to-sveltekit-3), read 26 Dec 2026 at version 3.7.0.

**When reviewing:** the right-hand column is correct on version 3. Do not report it as a mistake.

Needs Node 22.17, TypeScript 6, Svelte 5.57.1 and Vite 8.0.12 or later.

## Old to new

| Version 2 | Version 3 |
|---|---|
| `svelte.config.js` | Gone. Options go in `sveltekit({ ... })` in `vite.config.ts`, without the `kit` level |
| `$lib/foo` | `#lib/foo.ts`, declared under `imports` in `package.json`. The file extension is required |
| `$env/static/private`, `$env/dynamic/private` | `$app/env/private`, with every variable declared in `src/env.ts` |
| `$env/static/public`, `$env/dynamic/public` | `$app/env/public`, with `public: true` in `src/env.ts`. No `PUBLIC_` prefix needed |
| `$app/environment` | `$app/env` (`building`, `browser`, `dev`, `version`) |
| `$app/stores`, `$page` | `$app/state`, `page` (no `$`). Removed, not only deprecated |
| `use:enhance` | `{@attach enhance()}` from 3.7.0 |
| `invalidateAll()` | `refreshAll()` |
| `goto(url, { replaceState, keepFocus, noScroll })` | `goto(url, { replace, reset: false })` |
| `pushState()`, `replaceState()` | `goto(url, { shallow: true, state })` |
| `base`, `assets`, `resolveRoute` from `$app/paths` | `resolve('/blog/[slug]', { slug })`, `asset('logo.png')` |
| `json(data)`, `text(body)` | `Response.json(data)`, `new Response(body)` |
| `redirect(303, 'https://other.site')` | Needs `{ external: true }` or a list of allowed origins |
| `error(404, { message, code })` | `error(404, 'message', { code })` |
| `csrf.checkOrigin: false` | `csrf.trustedOrigins: ['https://...']`. The check cannot be turned off |
| `src/params/*.ts` | One `src/params.ts` with `defineParams` |
| `import type { Handle } from '@sveltejs/kit'` | From `@sveltejs/kit/hooks` |
| `tsconfig.json` extends `./.svelte-kit/tsconfig.json` | Extends `$app/tsconfig`, and lists its own `include` |
| `data-sveltekit-preload-data="off"` | `"false"` |

## Behaves differently, no error to warn you

- **`handleError` now gets every error**, the expected ones from `error()` too. An error tracker will
  fill with 404s unless the hook filters them.
- **`fail(400)` really answers 400** on enhanced forms. It used to be 200. Tests and monitoring notice.
- **Any `server` folder is server-only**, and so is a file named `server.ts`. Before, only
  `src/lib/server` was. Folders inside `src/routes` are the exception: they are not protected.
- **Cookies default to `path: '/'`.**
- **A form that posts to another page's action goes to that page** afterwards. Pass
  `update({ navigate: false })` to stay.
- **Clicking a link to the current page reloads its data.**
- **`page.url` is read-only.** Copy it first: `new URL(page.url.href)`.
- The `edge` runtime is gone from the Vercel adapter.

## Upgrading a version 2 app

1. Move to the last 2.x first and clear its deprecation warnings.
2. Commit, then `npx sv migrate sveltekit-3`. It does the renames, not the behaviour changes above.
3. Check every dependency that plugs into SvelteKit for version 3 support.
4. Go through "Behaves differently" by hand, then run the full checks.
