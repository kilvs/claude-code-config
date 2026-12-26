// Contract tests for a REST API, in any language. They only speak HTTP.
// Needs: npm i -D ajv ajv-formats yaml
// Run:   BASE_URL=http://localhost:3000/api/v1 API_KEY=... OTHER_API_KEY=... node --test contract.test.mjs
// API_KEY and OTHER_API_KEY belong to two different accounts. Use a test database: this creates data and leaves it there.
// Optional, and a test that skips is not a pass:
//   READ_ONLY_API_KEY  same account as API_KEY, read scope only
//   REVOKED_API_KEY, EXPIRED_API_KEY
//   LIMITED_API_KEY    spent until it gets a 429
//   ALLOWED_ORIGIN     one website the server allows
//   TOKEN_PRIVATE_KEY  Ed25519 PEM made for the test, with TOKEN_ISSUER and TOKEN_AUDIENCE
//   OPENAPI_FILE       when openapi.yaml is not beside this file
import assert from 'node:assert/strict';
import { createHmac, createPublicKey, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

const { BASE_URL, API_KEY, OTHER_API_KEY, LIMITED_API_KEY, ALLOWED_ORIGIN } = process.env;
const { READ_ONLY_API_KEY, REVOKED_API_KEY, EXPIRED_API_KEY } = process.env;
const { TOKEN_PRIVATE_KEY, TOKEN_ISSUER, TOKEN_AUDIENCE } = process.env;
for (const [name, value] of Object.entries({ BASE_URL, API_KEY, OTHER_API_KEY }))
	if (!value) throw new Error(`${name} is not set`);
if (!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE_URL) && process.env.ALLOW_REMOTE !== 'yes')
	throw new Error(`${BASE_URL} is not on this machine. For a test server set ALLOW_REMOTE=yes. Never use a live one.`);

const spec = parse(readFileSync(process.env.OPENAPI_FILE ?? new URL('openapi.yaml', import.meta.url), 'utf8'));
// In answers, a field that is not in the docs is a fault: it may be private.
for (const schema of Object.values(spec.components.schemas))
	if (schema.type === 'object') schema.additionalProperties ??= false;
const ajv = addFormats(new Ajv({ strict: false, allErrors: true }));
ajv.addSchema(spec, 'spec');

/** Fails when the answer is not what openapi.yaml promises, so the docs cannot drift from the code. */
function checkAgainstSpec(method, path, response, body) {
	const template = Object.keys(spec.paths).find((candidate) =>
		new RegExp(`^${candidate.replace(/\{[^}]+\}/g, '[^/]+')}$`).test(path.split('?')[0])
	);
	const operation = spec.paths[template]?.[method.toLowerCase()];
	if (!operation) return;
	let documented = operation.responses[response.status];
	assert.ok(documented, `${method} ${template} answered ${response.status}, which openapi.yaml does not list`);
	if (documented.$ref) documented = spec.components.responses[documented.$ref.split('/').at(-1)];
	if (!documented.content) return assert.equal(body, undefined);
	const [type, { schema }] = Object.entries(documented.content)[0];
	assert.equal(response.headers.get('content-type')?.split(';')[0], type);
	const validate = ajv.compile({ $ref: `spec${schema.$ref}` });
	assert.ok(validate(body), `${method} ${template} ${response.status}: ${ajv.errorsText(validate.errors)}`);
}

async function call(method, path, { key = API_KEY, body, raw, headers = {} } = {}) {
	const response = await fetch(BASE_URL + path, {
		method,
		headers: {
			...(key && { authorization: `Bearer ${key}` }),
			// Sent on DELETE too: SvelteKit refuses a DELETE that has no content type.
			...(method !== 'GET' && { 'content-type': 'application/json' }),
			...headers
		},
		body: raw ?? (body === undefined ? undefined : JSON.stringify(body))
	});
	const text = await response.text();
	const parsed = text ? JSON.parse(text) : undefined;
	checkAgainstSpec(method, path, response, parsed);
	assert.ok(response.headers.get('x-request-id'), 'no X-Request-Id');
	return { status: response.status, headers: response.headers, body: parsed };
}

function assertProblem(response, status, type) {
	assert.equal(response.status, status, JSON.stringify(response.body));
	assert.equal(response.headers.get('content-type')?.split(';')[0], 'application/problem+json');
	assert.equal(response.body.requestId, response.headers.get('x-request-id'));
	assert.equal(response.body.status, status);
	assert.ok(response.body.type.endsWith(`/${type}`), response.body.type);
}

async function create(title = `Task ${randomUUID()}`) {
	const response = await call('POST', '/tasks', { body: { title } });
	assert.equal(response.status, 201, JSON.stringify(response.body));
	return response.body;
}

test('every documented route needs a login', async () => {
	for (const [template, operations] of Object.entries(spec.paths))
		for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
			const operation = operations[method];
			if (!operation || operation.security?.length === 0) continue; // `security: []` marks a public route
			const response = await call(method.toUpperCase(), template.replace(/\{[^}]+\}/g, randomUUID()), { key: '' });
			assertProblem(response, 401, 'unauthenticated');
		}
});

test('refuses a missing, wrong, revoked or expired key', async () => {
	for (const key of ['', 'sk_wrong', 'a.b.c', REVOKED_API_KEY, EXPIRED_API_KEY].filter((key) => key !== undefined)) {
		const response = await call('GET', '/tasks', { key });
		assertProblem(response, 401, 'unauthenticated');
		assert.match(response.headers.get('www-authenticate'), /^Bearer/);
	}
});

test('creates, reads, changes and deletes', async () => {
	const created = await call('POST', '/tasks', { body: { title: ' Buy milk ' } });
	assert.equal(created.status, 201);
	assert.equal(created.body.title, 'Buy milk');
	const location = new URL(created.headers.get('location'), BASE_URL);
	assert.equal(location.pathname, `${new URL(BASE_URL).pathname}/tasks/${created.body.id}`);

	const path = `/tasks/${created.body.id}`;
	assert.deepEqual((await call('GET', path)).body, created.body);
	const changed = await call('PATCH', path, { body: { status: 'done' } });
	assert.deepEqual(changed.body, { ...created.body, status: 'done' });
	assert.equal((await call('DELETE', path)).status, 204);
	assertProblem(await call('GET', path), 404, 'not-found');
	assertProblem(await call('DELETE', path), 404, 'not-found');
});

test('names the field that is wrong', async () => {
	const { id } = await create();
	const cases = [
		['POST', '/tasks', {}, '#/title'],
		['POST', '/tasks', { title: '   ' }, '#/title'],
		['POST', '/tasks', { title: 5 }, '#/title'],
		['POST', '/tasks', { title: 'x'.repeat(201) }, '#/title'],
		['POST', '/tasks', { title: '🙂'.repeat(201) }, '#/title'],
		['POST', '/tasks', { title: 'null byte \u0000' }, '#/title'],
		['POST', '/tasks', { title: 'ok', ownerId: 'someone-else' }, '#/ownerId'],
		['PATCH', `/tasks/${id}`, { status: 'nope' }, '#/status'],
		['PATCH', `/tasks/${id}`, { title: null }, '#/title'],
		['PATCH', `/tasks/${id}`, { id: randomUUID() }, '#/id']
	];
	for (const [method, path, body, pointer] of cases) {
		const response = await call(method, path, { body });
		assertProblem(response, 422, 'validation-failed');
		assert.ok(response.body.errors.some((error) => error.pointer === pointer), JSON.stringify(response.body));
	}
	assertProblem(await call('PATCH', `/tasks/${id}`, { body: {} }), 422, 'validation-failed');
	assertProblem(await call('POST', '/tasks', { body: [] }), 422, 'validation-failed');
	await create('🙂'.repeat(200)); // an emoji is one character
});

test('refuses a body it cannot read', async () => {
	assertProblem(await call('POST', '/tasks', { raw: '{"title":' }), 400, 'invalid-request');
	assertProblem(await call('POST', '/tasks', { raw: '{"title":"a"} extra' }), 400, 'invalid-request');
	assertProblem(await call('POST', '/tasks', { raw: '' }), 400, 'invalid-request');
	const xml = { raw: '<a/>', headers: { 'content-type': 'application/xml' } };
	assertProblem(await call('POST', '/tasks', xml), 415, 'unsupported-media-type');
	const huge = { body: { title: 'x'.repeat(2_000_000) } };
	assertProblem(await call('POST', '/tasks', huge), 413, 'body-too-large');
});

test("hides another account's data", async () => {
	const mine = await create();
	const path = `/tasks/${mine.id}`;
	const other = { key: OTHER_API_KEY };
	assertProblem(await call('GET', path, other), 404, 'not-found');
	assertProblem(await call('PATCH', path, { ...other, body: { title: 'taken' } }), 404, 'not-found');
	assertProblem(await call('DELETE', path, other), 404, 'not-found');
	const theirs = await call('GET', '/tasks?limit=100', other);
	assert.ok(!theirs.body.data.some((task) => task.id === mine.id));
	assert.deepEqual((await call('GET', path)).body, mine);
});

test('answers 404, not 500, to a malformed id', async () => {
	for (const id of ['123', 'not-a-uuid', "'%20or%201=1", '%00'])
		assertProblem(await call('GET', `/tasks/${id}`), 404, 'not-found');
});

test('pages through everything once, even while rows are added', async () => {
	const ids = (await Promise.all(Array.from({ length: 25 }, () => create()))).map((task) => task.id);
	const seen = [];
	let cursor = null;
	do {
		const page = await call('GET', `/tasks?limit=10${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
		assert.ok(page.body.data.length <= 10);
		seen.push(...page.body.data.map((task) => task.id));
		cursor = page.body.nextCursor;
		await create();
	} while (cursor);
	assert.equal(new Set(seen).size, seen.length, 'a row came back twice');
	assert.ok(ids.every((id) => seen.includes(id)), 'a row was skipped');
});

test('filters by status', async () => {
	const [open, done] = [await create(), await create()];
	await call('PATCH', `/tasks/${done.id}`, { body: { status: 'done' } });
	const { data } = (await call('GET', '/tasks?status=done&limit=100')).body;
	assert.ok(data.every((task) => task.status === 'done'));
	assert.ok(data.some((task) => task.id === done.id) && !data.some((task) => task.id === open.id));
});

test('refuses bad list options', async () => {
	const id = randomUUID();
	const cursors = [
		{},
		{ id },
		{ t: 0 },
		{ t: -1, id },
		{ t: 1e300, id },
		{ t: '2026-02-31T00:00:00Z', id },
		{ t: 0, id: `urn:uuid:${id}` + '\u0000' },
		{ t: 0, id: 'x' }
	].map((value) => `cursor=${Buffer.from(JSON.stringify(value)).toString('base64url')}`);
	const queries = ['limit=0', 'limit=101', 'limit=ten', 'limit=', 'limit=1.5', 'limit=5&limit=6', 'status=nope', 'cursor=', 'cursor=nonsense'];
	for (const query of [...queries, ...cursors]) assertProblem(await call('GET', `/tasks?${query}`), 400, 'invalid-request');

	// The parser may accept this spelling of an id. The database must still never see it.
	const spelled = Buffer.from(JSON.stringify({ t: 0, id: `urn:uuid:${id}` })).toString('base64url');
	assert.ok((await call('GET', `/tasks?cursor=${spelled}`)).status < 500);
});

test('creates once for one Idempotency-Key', async () => {
	const body = { title: `Once ${randomUUID()}` };
	const headers = { 'idempotency-key': randomUUID() };
	const answers = await Promise.all(Array.from({ length: 10 }, () => call('POST', '/tasks', { body, headers })));
	assert.deepEqual([...new Set(answers.map((answer) => answer.status))], [201]);
	assert.equal(new Set(answers.map((answer) => answer.body.id)).size, 1);
	assert.equal(new Set(answers.map((answer) => answer.headers.get('location'))).size, 1);
	const quoted = await call('POST', '/tasks', { body, headers: { 'idempotency-key': `"${headers['idempotency-key']}"` } });
	assert.equal(quoted.body.id, answers[0].body.id);

	for (const key of ['', 'k'.repeat(256), 'caf\u00e9'])
		assertProblem(await call('POST', '/tasks', { body, headers: { 'idempotency-key': key } }), 400, 'invalid-request');

	const reused = await call('POST', '/tasks', { body: { title: 'Something else' }, headers });
	assertProblem(reused, 422, 'idempotency-key-reused');
	const other = await call('POST', '/tasks', { body, headers, key: OTHER_API_KEY });
	assert.equal(other.status, 201);
	assert.notEqual(other.body.id, answers[0].body.id);
});

test('uses the same error format for unknown paths and methods', async () => {
	assertProblem(await call('GET', '/nothing-here'), 404, 'not-found');
	const response = await call('PUT', '/tasks', { body: {} });
	assertProblem(response, 405, 'method-not-allowed');
	assert.match(response.headers.get('allow'), /GET/);
	assert.match(response.headers.get('allow'), /POST/);
});

test('a read-only key cannot write', { skip: !READ_ONLY_API_KEY }, async () => {
	const key = READ_ONLY_API_KEY;
	const path = `/tasks/${(await create()).id}`;
	assert.equal((await call('GET', path, { key })).status, 200);
	assertProblem(await call('POST', '/tasks', { key, body: { title: 'No' } }), 403, 'forbidden');
	assertProblem(await call('PATCH', path, { key, body: { title: 'No' } }), 403, 'forbidden');
	assertProblem(await call('DELETE', path, { key }), 403, 'forbidden');
});

test('accepts a good access token and refuses forged ones', { skip: !TOKEN_PRIVATE_KEY }, async () => {
	const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
	const withKey = (key) => (text) => sign(null, Buffer.from(text), key).toString('base64url');
	const token = (changes = {}, alg = 'EdDSA', signature = withKey(TOKEN_PRIVATE_KEY)) => {
		const now = Math.floor(Date.now() / 1000);
		const claims = { iss: TOKEN_ISSUER, aud: TOKEN_AUDIENCE, sub: 'token-user', exp: now + 60, scope: 'tasks:read', ...changes };
		const text = `${encode({ alg, typ: 'JWT' })}.${encode(claims)}`;
		return `${text}.${signature(text)}`;
	};
	assert.equal((await call('GET', '/tasks', { key: token() })).status, 200);
	assertProblem(await call('GET', '/tasks', { key: token({ scope: '' }) }), 403, 'forbidden');

	const publicPem = createPublicKey(TOKEN_PRIVATE_KEY).export({ type: 'spki', format: 'pem' });
	// Same valid claims for another user, but the signature of the first token. Only the signature is wrong.
	const swapped = [...token({ sub: 'someone-else' }).split('.').slice(0, 2), token().split('.')[2]].join('.');
	const forged = {
		expired: token({ exp: 1 }),
		'without an expiry': token({ exp: undefined }),
		'without a user': token({ sub: undefined }),
		'for another audience': token({ aud: 'something-else' }),
		'from another issuer': token({ iss: 'https://evil.example' }),
		unsigned: token({}, 'none', () => ''),
		'signed with the public key': token({}, 'HS256', (text) => createHmac('sha256', publicPem).update(text).digest('base64url')),
		'signed with another key': token({}, 'EdDSA', withKey(generateKeyPairSync('ed25519').privateKey)),
		'changed after signing': swapped
	};
	for (const [name, key] of Object.entries(forged)) {
		const response = await call('GET', '/tasks', { key });
		assert.equal(response.status, 401, `accepted a token ${name}`);
	}
});

test('only listed websites may call it from a browser', { skip: !ALLOWED_ORIGIN }, async () => {
	const preflight = (origin) =>
		fetch(`${BASE_URL}/tasks`, {
			method: 'OPTIONS',
			headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization, content-type, idempotency-key' }
		});
	const allowed = await preflight(ALLOWED_ORIGIN);
	assert.equal(allowed.status, 204);
	assert.equal(allowed.headers.get('access-control-allow-origin'), ALLOWED_ORIGIN);
	assert.match(allowed.headers.get('access-control-allow-headers'), /authorization/i);
	assert.match(allowed.headers.get('access-control-allow-methods'), /PATCH/);
	assert.match(allowed.headers.get('vary'), /origin/i);
	for (const origin of ['https://evil.example', `${ALLOWED_ORIGIN}.evil.example`, 'null'])
		assert.equal((await preflight(origin)).headers.get('access-control-allow-origin'), null);

	// Without the header on errors, a browser app sees "network error" instead of the real reason.
	const refused = await call('GET', '/tasks', { key: '', headers: { origin: ALLOWED_ORIGIN } });
	assert.equal(refused.headers.get('access-control-allow-origin'), ALLOWED_ORIGIN);
});

test('slows down a key that asks too often', { skip: !LIMITED_API_KEY }, async () => {
	for (let sent = 0; sent < 2000; sent += 20) {
		const batch = await Promise.all(Array.from({ length: 20 }, () => call('GET', '/tasks?limit=1', { key: LIMITED_API_KEY })));
		const refused = batch.find((response) => response.status === 429);
		if (!refused) continue;
		assertProblem(refused, 429, 'rate-limited');
		assert.ok(Number(refused.headers.get('retry-after')) >= 1);
		assert.equal((await call('GET', '/tasks')).status, 200, 'one busy key must not block another');
		return;
	}
	assert.fail('2,000 requests and no 429');
});
