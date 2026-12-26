# Using the rest-api skill

For anyone who has this skill, new to it or not. `SKILL.md` is what Claude follows. This page is for you.

## What it is for

- **Use it** when something outside your web app needs its data: a phone app, another company, a script,
  or a separate backend. Also to check an API someone else wrote.
- **Do not use it** for a website's own pages and forms. They do not need an API.
- It works for any language. SvelteKit has a complete example to copy.

## Set it up once

1. The folder `rest-api` has to be in your Claude skills folder. Link it, so updates reach you.
   Change the first path to where your copy is:

   ```sh
   # macOS
   ln -s ~/path/to/skills/rest-api ~/.claude/skills/rest-api
   ```

   ```powershell
   # Windows
   New-Item -ItemType Junction -Path "$HOME\.claude\skills\rest-api" -Target "C:\path\to\skills\rest-api"
   ```

2. Start a new Claude Code session and type `/rest-api`. If it shows up, it is ready.
3. The tests need a current Node (tested on 26). The example uses Postgres.

`sveltekit-app` is a partner skill. This one works without it.

## How to ask

| You want | Say something like |
|---|---|
| A new API | "Use rest-api. Plan an API for bookings: the phone app reads and creates them. Show me the endpoints first." |
| One more endpoint | "Add an endpoint to cancel a booking. Follow the API that is already here." |
| A check of an API | "Review this API with rest-api. Go through 'Before calling it done' and show what fails." |
| A web app that calls an API | "Call the bookings API from this SvelteKit app as the signed-in user, the way rest-api shows." |

Tell it three things up front, or it has to guess: **who calls the API, what they may see, and what they
may change.**

## The rules

1. **The project comes first.** If its own rules or its existing API differ from this skill, follow the
   project.
2. **Agree the endpoints before the code.** `openapi.yaml` is that agreement. Change it in the same
   commit as the code.
3. **No real keys anywhere but a password manager and the server's settings.** Not in code, tests, chat,
   screenshots or commits. A key that slipped out is revoked and replaced, not just deleted from the file.
4. **Never run the tests against a live server.** They create data and use up a key's limit. They refuse
   any address that is not your own machine unless you set `ALLOW_REMOTE=yes`, which is for test
   servers only.
5. **Test with two accounts.** Most API leaks are one customer seeing another's data.
6. **Do not remove or rename what callers already use.** That needs a new version and a warning first.
7. **Do not switch a check off to get past it.** Ask.
8. **Going live is the project owner's decision**, not yours and not Claude's.

## Before you hand it over

Send these with your work:

- [ ] The test result, with the number passed, failed and skipped. Skipped is not passed.
- [ ] `npx @redocly/cli lint openapi.yaml` passes.
- [ ] The "Before calling it done" list in `SKILL.md`, ticked.
- [ ] What you did not test, in plain words.
- [ ] Which settings the server needs (names only), and who creates the first key.

## When something is wrong

| You see | It is usually |
|---|---|
| Every test fails | The server is not running, or `BASE_URL` is wrong |
| 401 with a key you trust | The key is not in this database, expired, or missing the word `Bearer` |
| `DELETE` gets 403 only in the built SvelteKit app | No `Content-Type: application/json`. See the traps in `references/sveltekit.md` |
| "openapi.yaml does not list" | The code answers something the docs do not promise. Decide which one is right |
| The browser says "network error" but the API works elsewhere | The website is not in the allowed list (CORS) |

Quote the `X-Request-Id` of the failing answer. It finds the exact line in the server's log.

## What it does not cover

Payments and other outside calls inside an idempotent request, receiving webhooks, file uploads, live
updates, GraphQL, and a login service that changes its keys. It has not been tested on a real deploy or
under heavy load.

## Improving it

- Found a gap or a mistake? Fix it here, not only in your project, so everyone gets it. Send it the way
  this folder's owner takes changes.
- The files in `examples/` are tested. If you change one, run the contract tests on a server built from
  it.
- Add a dated line under "Changes" in `SKILL.md`: what changed and why. No client names, no real keys.
