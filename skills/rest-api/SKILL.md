---
name: rest-api
description: "Design, build, review or test a REST API on any stack: endpoint names, status codes, one error format (RFC 9457), validation, API keys and bearer tokens, ownership checks, cursor pagination, rate limits, idempotency keys, versioning, CORS, OpenAPI docs and contract tests. Has a complete, tested example for SvelteKit (+server.ts), plus an OpenAPI file and a test suite that runs against a server in any language. Use when adding or changing an HTTP API, a +server.ts route or a public endpoint, when a separate backend is needed for a web or phone app, or when reviewing one."
---

## Changes

- 26 Dec 2026: new. Written from the RFCs (9110, 9457, 6750, 8594, 9745), the two IETF drafts named
  below, OWASP's REST cheat sheet and API Top 10 (2023), Stripe's idempotency docs and Zalando's API
  guidelines. The SvelteKit example, and a Go one that is not in this copy, were run against the
  same tests on Postgres 17 (SvelteKit 3.7.0). A separate review then found faults the first tests missed, so both were fixed. 30 faults
  were put in one at a time, and the tests caught each one. That is not proof there are no others. Not
  tested: a real deploy, load, and access tokens from a real login service.

# REST APIs

## First

1. **Is an API needed at all?** A web app's own pages do not need one: use its load functions and form
   actions (or the framework's equivalent). Build an API when a phone app, another company, a script or
   a second service calls it.
2. **Follow the API that is already there.** If the repo has its own error format, naming or paging,
   match it, even where it differs from this page. Two styles in one API is worse than either.
3. **Write `openapi.yaml` before the code.** Start from `examples/openapi.yaml`. It is the agreement
   between both sides, and the tests check the code against it.

| Read | When |
|---|---|
| `references/sveltekit.md` | Building it in SvelteKit, or calling a separate API from SvelteKit |
| `GUIDE.md` | Someone new is using this skill: set-up, how to ask, the rules, what to hand over |
| `examples/` | Copy from here. These files are the ones that were tested |

Any other stack: this page, `examples/openapi.yaml` and `examples/contract.test.mjs`.

## Rules for Claude

1. The project's own `CLAUDE.md` and its existing API come before this page.
2. Show the endpoints you plan as a short table (method, address, who may call it, what it returns)
   and get a yes before writing a new API. Adding one endpoint to an existing API does not need it.
3. Never write a real key, token or private key into a file, a test or a chat. Settings go in `.env`,
   which is not committed, and `.env.example` lists the names only.
4. Run the contract tests on this machine or a test server, never a live one. They create data.
5. Never weaken a check to make a test pass. Fix the code, or say the test is wrong and why.
6. Changing or removing something callers already use is a new version. Stop and ask first.
7. Do not deploy, push, or create, show or revoke a live key without a clear yes from the owner.
8. Report what ran, what failed and what was not tested. A skipped test is "not tested".

## Endpoint names

- Plural nouns, lowercase, hyphens: `/api/v1/invoice-lines`. The method is the verb, so never
  `/getTasks` or `/tasks/delete`.
- One thing: `/tasks/{taskId}`. Nest one level at most, and only when the child cannot exist alone:
  `/tasks/{taskId}/comments`.
- An action that is not create, read, change or delete becomes a noun: `POST /tasks/{taskId}/reminders`.
- JSON fields and query names in `camelCase`. Dates as UTC text, `2026-12-26T09:30:00.000Z`. Money as
  whole cents plus a currency, never a decimal number.
- Ids are random (UUID), not 1, 2, 3, which tell people how many you have. They do not replace the
  ownership check.
- Always answer with an object, never a bare list: `{ "data": [...], "nextCursor": null }`. A list
  leaves no room to add anything later.

## Methods and status codes

| Request | Success |
|---|---|
| `GET` one or a list | 200. An empty list is 200, not 404 |
| `POST` create | 201, a `Location` header and the new record |
| `PATCH` change some fields | 200 and the whole record |
| `DELETE` | 204, no body |
| Work that finishes later | 202 and an address to check |

| Failure | Status |
|---|---|
| Body is not JSON, or a query value or cursor is wrong | 400 |
| No key or token, or a bad one | 401, with `WWW-Authenticate: Bearer` |
| Known caller, but the key may not do this | 403 |
| Does not exist, **or belongs to someone else** | 404 |
| Method not supported here | 405, with `Allow` |
| Clashes with the current state (name taken, already paid) | 409 |
| Body too large / not JSON type | 413 / 415 |
| JSON is fine, a field is not | 422 |
| Too many requests | 429, with `Retry-After` |
| Our fault | 500, with no details |

Never answer 200 with an error inside. `GET` never changes anything.

## One error format

RFC 9457, content type `application/problem+json`, for every failure, including 404 and 405 from the
framework itself:

```json
{
  "type": "https://example.com/problems/validation-failed",
  "title": "Some fields are not valid",
  "status": 422,
  "requestId": "5c5cde01-d500-4322-8a1a-9d1082ca9cee",
  "errors": [{ "pointer": "#/title", "detail": "must not be empty" }]
}
```

- Programs check `type`, so it never changes. `title` and `detail` are for people and may.
- List every wrong field at once where the library allows it.
- `requestId` is also in the `X-Request-Id` header of every answer. Log one line per request with it, or
  the id leads nowhere. Leave the query out of that line: it can hold user data.
- An unknown error is logged in full and answered as a plain 500. No SQL, stack trace or file path.
- Check what the log line holds. Some database libraries put the query values in the error message.

## Validation

- Check the body, query, path id and headers at the edge, with a schema. Trust none of them after a
  type cast.
- **Refuse unknown fields.** It catches typos, and it stops a caller setting `ownerId` or `role`.
- Build the answer from a list of allowed fields, never from the whole database row.
- "Not sent" and `null` differ in a `PATCH`. Decide what `null` means and test it.
- Limit body size, text length and list length. OpenAPI counts an emoji as one character. JavaScript's
  `.length` counts two. Refuse control characters: Postgres rejects a null byte
  with an error, which would become a 500.
- A malformed id is a 404. Passed straight to a `uuid` column it is a 500. Give the database the parsed
  value, not the text that was sent: a parser may accept spellings the database refuses.
- Dates always have the same length, with three decimals. Some languages drop trailing zeros.
- An address the caller gives you (a webhook, an image) can point inside your network. Allow `https`
  only and refuse private addresses.

## Keys and tokens

Both arrive as `Authorization: Bearer ...`. Never in the address, where logs and history keep them.

| | API key | Access token |
|---|---|---|
| For | A server or script | A signed-in user, in a phone app or another service |
| Life | Months, until revoked | Minutes |
| Check | Look it up in the database | Check the signature |
| Cancel | At once | When it expires, so keep it short |

- **Keys:** at least 128 random bits, with a prefix such as `sk_` so leaked ones can be found. Store
  only the SHA-256 hash and show the key once. (A slow password hash is for passwords, which people
  choose. A random key does not need it.) Give each a name, scopes, and a way to expire and be revoked.
- **Tokens:** fix the algorithm in code, never take it from the token. Require and check `iss`, `aud`,
  `exp` and `sub`.
- **Do not accept the website's login cookie on the API.** Any site could then make a visitor's
  browser send requests. Keep cookies for the site and headers for the API.
- One wrapper does login, limit and scope, and every route uses it. Nothing forces that, so the contract
  tests call every route in `openapi.yaml` without a key and expect 401. A route missing from that file
  is not tested, so add it there first.

## Ownership

The most common serious API hole (OWASP API1). Logged in is not the same as allowed.

- Put the owner in the query itself: `where id = $1 and owner_id = $2`. Do this on read, change **and**
  delete, and in lists, exports and nested records.
- The owner comes from the key or token, never from the body, address or a header.
- Someone else's record answers exactly like a missing one: 404.
- Test it with two accounts on every route.

## Pages of results

Cursor, not page numbers: `?limit=20&cursor=...`, answer `nextCursor`, `null` at the end. Page numbers
skip or repeat rows when something is added, and slow down on later pages.

- Sort by a column **plus the id**, and compare both: `(created_at, id) < ($1, $2)`. With the date
  alone, rows made at the same moment are lost.
- Index the same columns in the same order: `(owner_id, created_at desc, id desc)`.
- Ask for one row more than `limit`. If it comes back, there is a next page.
- **The date must survive the round trip.** Postgres keeps microseconds and JavaScript keeps
  milliseconds, so rows go missing or repeat. Make the column `timestamptz(3)`.
- The cursor is opaque to callers but not secret. Check it like any input, and keep the owner in the
  query. Put the date in it as a number with a range: `2026-02-31` looks like a date and gives a 500.
- Set a maximum `limit` (100). Leave out a total count unless someone needs it: it is slow.

## Rate limits

- Count per key or user, in a store all servers share. A counter in memory doubles with a second
  server and resets on every deploy.
- Over the limit: 429 with `Retry-After` in seconds. Those two are the standard.
- `RateLimit` and `RateLimit-Policy` headers are still an IETF draft (version 12, Nov 2026) and their
  parameters may still change. Send them as a help, and do not build on them.
- Requests without a valid key never reach that counter. Limit those by address at the load balancer
  or firewall. Login forms need their own, stricter limit.

## Idempotency

A phone loses signal after `POST`. Did it work? With an `Idempotency-Key` the app can send it again
and nothing is created twice. (`Idempotency-Key` is also a draft, version 9, but widely used.)

- Offer it on `POST` that creates or charges. `GET`, `PATCH` to fixed values and `DELETE` do not need it.
- Save owner, key, a hash of the request and the answer. Same key and same request: send the saved
  answer. Same key, different request: 422. Forget keys after 24 hours, and say so in the docs.
- Saved answers are user data. Delete old rows every day, or they stay forever:
  `delete from idempotency_keys where created_at < now() - interval '24 hours'`, and
  `delete from rate_limits where window_start < now() - interval '1 day'`.
- Allow plain characters only, 1 to 255. Other bytes make Postgres fail.
- **Claim the key and do the work in one database transaction.** A second request then waits for the
  first and gets its answer, and a failure leaves nothing behind. Looking first and saving later lets
  two requests at the same moment both through.
- If the work calls another service (a payment), the transaction cannot cover it. Save the key as
  "started" first, answer 409 while it runs, and pass the same key on to that service. Not in the
  examples.

## Versions

- Put it in the address: `/api/v1`. Easy to see, log and route. (Zalando argues for headers. Follow
  the API you are in.)
- **Not a new version:** a new endpoint, a new optional field in a request, a new field in an answer.
  Tell callers to ignore fields they do not know.
- **A new version:** removing or renaming a field, changing its type or meaning, a new required field,
  a stricter rule, a new value in a list callers switch on.
- To retire one: run both, tell callers, and send `Deprecation: @1798243200` and
  `Sunset: Wed, 30 Jun 2027 23:59:59 GMT`. Check the logs for who still calls it before turning it off.

## CORS

Only needed when a web page on **another** address calls the API from the browser. Phones, servers and
your own site do not need it, so the default is none.

- List the exact addresses allowed. Never copy back whatever `Origin` was sent, and never match with
  "contains" or "ends with".
- Send `Vary: Origin`, or a cache hands one site's answer to another.
- Put the headers on errors too. Without them the browser hides the real error and says "network error".
- Answer `OPTIONS` before the login check: the browser sends it without the key.
- It is not security. It only tells browsers what a page may read. Scripts ignore it.

## Docs

`openapi.yaml` lives in the repo and changes in the same commit as the code. Use version 3.1: 3.2 is
out, but check that your tools read it first.

```bash
npx @redocly/cli lint openapi.yaml
npx @redocly/cli build-docs openapi.yaml -o docs.html
npx openapi-typescript openapi.yaml -o src/lib/api-types.ts   # types for a TypeScript caller
```

Write down what the file cannot say: how to get a key, the limits, how long idempotency keys last, and
how changes are announced.

## Tests

Copy `examples/contract.test.mjs` and rename the task parts. It only speaks HTTP, so it works for any
language, and it checks every answer against `openapi.yaml`. Run it against a test database:

```bash
npm i -D ajv ajv-formats yaml
BASE_URL=http://localhost:3000/api/v1 API_KEY=... OTHER_API_KEY=... node --test contract.test.mjs
```

A test that skips is not a pass: set the optional keys at the top of the file too. Then break the
ownership check on purpose once and see the test fail. If every test fails, the server is not running,
and that proves nothing.

It cannot reach inside the server, so also test by hand or in the project's own tests:
- Many rows with the same `created_at` page through without loss.
- With the database broken, the answer is a plain 500 and the log has the cause.
- A request in progress still finishes when the server is told to stop.

## Before calling it done

- [ ] Every route is in `openapi.yaml` and uses the one wrapper. Every query has the owner in it.
- [ ] Two accounts tested on every route. A read-only key cannot write.
- [ ] Every failure is `application/problem+json`, including unknown paths and methods.
- [ ] Unknown fields, wrong types, `null`, empty, huge and malformed ids tested. None gives a 500.
- [ ] Lists have a maximum, and the sort has the id in it.
- [ ] Keys stored as hashes. No key or token in an address or a log.
- [ ] `POST` that creates or charges accepts `Idempotency-Key`, tested with requests at the same moment.
- [ ] Rate limit shared between servers, 429 has `Retry-After`. A daily job deletes old rows.
- [ ] CORS off, or an exact list.
- [ ] `openapi.yaml` passes the lint and the contract tests pass with none skipped.

## Sources

- Errors: https://www.rfc-editor.org/rfc/rfc9457 · Status codes: https://www.rfc-editor.org/rfc/rfc9110
- Bearer tokens: https://www.rfc-editor.org/rfc/rfc6750
- Retiring a version: https://www.rfc-editor.org/rfc/rfc9745, https://www.rfc-editor.org/rfc/rfc8594
- Drafts: https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/,
  https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
- Security: https://owasp.org/API-Security/editions/2023/en/0x11-t10/,
  https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html
- Practice: https://docs.stripe.com/api/idempotent_requests, https://opensource.zalando.com/restful-api-guidelines/
