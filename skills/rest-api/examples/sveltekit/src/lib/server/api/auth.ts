import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { importSPKI, jwtVerify } from 'jose';
import { TOKEN_AUDIENCE, TOKEN_ISSUER, TOKEN_PUBLIC_KEY } from '$app/env/private';
import { db } from '#lib/server/db/index.ts';
import { apiKey } from '#lib/server/db/schema.ts';
import { Problem } from './problem.ts';

export type Scope = 'tasks:read' | 'tasks:write';

/** Who is asking. Every query uses `ownerId`; nothing in the request can set it. */
export type Caller = { ownerId: string; limitId: string; scopes: string[] };

const KEY_PREFIX = 'sk_';
const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

/** Returns the key to show once and the hash to store. */
export function newApiKey() {
	const key = KEY_PREFIX + randomBytes(32).toString('base64url');
	return { key, hash: hashKey(key) };
}

export async function authenticate(request: Request): Promise<Caller> {
	const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
	const caller =
		token && (token.startsWith(KEY_PREFIX) ? await fromKey(token) : await fromToken(token));
	if (!caller) {
		throw new Problem('unauthenticated', {
			detail: 'Send a valid key or token in the Authorization header.',
			headers: { 'www-authenticate': 'Bearer' }
		});
	}
	return caller;
}

async function fromKey(key: string): Promise<Caller | undefined> {
	const [found] = await db
		.select({ id: apiKey.id, ownerId: apiKey.ownerId, scopes: apiKey.scopes })
		.from(apiKey)
		.where(
			and(
				eq(apiKey.hash, hashKey(key)),
				isNull(apiKey.revokedAt),
				or(isNull(apiKey.expiresAt), gt(apiKey.expiresAt, new Date()))
			)
		);
	return found && { ownerId: found.ownerId, limitId: `key:${found.id}`, scopes: found.scopes };
}

let publicKey: ReturnType<typeof importSPKI> | undefined;

async function fromToken(token: string): Promise<Caller | undefined> {
	publicKey ??= importSPKI(TOKEN_PUBLIC_KEY, 'EdDSA');
	const verified = await jwtVerify(token, await publicKey, {
		algorithms: ['EdDSA'], // never trust the algorithm named in the token
		issuer: TOKEN_ISSUER,
		audience: TOKEN_AUDIENCE,
		requiredClaims: ['exp', 'sub']
	}).catch(() => undefined);
	if (!verified?.payload.sub) return undefined;

	const { sub, scope } = verified.payload;
	return {
		ownerId: sub,
		limitId: `user:${sub}`,
		scopes: typeof scope === 'string' ? scope.split(' ') : []
	};
}
