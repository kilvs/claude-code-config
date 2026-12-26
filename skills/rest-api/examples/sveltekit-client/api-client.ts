import { importPKCS8, SignJWT } from 'jose';
import { API_URL, TOKEN_AUDIENCE, TOKEN_ISSUER, TOKEN_PRIVATE_KEY } from '$app/env/private';

let privateKey: ReturnType<typeof importPKCS8> | undefined;

/** Calls the separate API as this user. Pass the id from the checked session, never from the request. */
export async function callApi(userId: string, path: string, init: RequestInit = {}) {
	privateKey ??= importPKCS8(TOKEN_PRIVATE_KEY, 'EdDSA');
	const token = await new SignJWT({ scope: 'tasks:read tasks:write' })
		.setProtectedHeader({ alg: 'EdDSA' })
		.setSubject(userId)
		.setIssuer(TOKEN_ISSUER)
		.setAudience(TOKEN_AUDIENCE)
		.setExpirationTime('5m')
		.sign(await privateKey);

	const headers = new Headers(init.headers);
	headers.set('authorization', `Bearer ${token}`);
	headers.set('content-type', 'application/json'); // on DELETE too: a SvelteKit API refuses it otherwise
	return fetch(API_URL + path, { ...init, headers, signal: AbortSignal.timeout(10_000) });
}
