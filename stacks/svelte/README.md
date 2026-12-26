# Svelte and SvelteKit playbook

**Status:** learning. Since 26th Dec 2026. No project built on it yet.

## What it is used for
Web apps: logins, dashboards, internal tools, anything with its own data. Marketing sites stay on
Webflow or Astro.

## Conventions
The skill `sveltekit-app` holds the rules. In short:

- SvelteKit is the front end and the back end. Postgres, Drizzle, Better Auth, Valibot.
- A separate API only when something other than this site needs it, or the work is heavy and long.
- Load functions and form actions. Remote functions stay off while they are experimental.
- Login and ownership are checked in every load and action, never only in a layout.
- Hosting on AWS: a container on ECS Express Mode. Amplify for small, quiet apps.

## Accounts and tools
- AWS, GitHub and domain accounts come from the org card.
- Svelte's own command line tool: `npx sv`. Live docs and a code checker: `npx @sveltejs/mcp`.
- Docker Desktop has to be running for the local database and for testing the image.

## Gotchas that became rules
The skill has a "Lessons" table in `SKILL.md` and one in `references/aws.md`. Add new ones there.

## Pointers
- Skill: `skills/sveltekit-app/` (`backend.md`, `aws.md`, `kit3.md` for version 3, `review.md`).
- Docs: https://svelte.dev/docs. AWS links are at the end of `references/aws.md`.
- Related skills: `env-files`, `neon-postgres`, `design-craft-check`.
