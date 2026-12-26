import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { API_ALLOWED_ORIGINS } from '$app/env/private';
import { auth } from '#lib/server/auth.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';

const allowedOrigins = API_ALLOWED_ORIGINS.split(',').map((origin) => origin.trim());

/** The API reads keys and tokens only, never the session cookie, so it skips the login below. */
const handleApi: Handle = async ({ event, resolve }) => {
	const { request } = event;
	const started = performance.now();
	event.locals.requestId = crypto.randomUUID();
	const isPreflight =
		request.method === 'OPTIONS' && request.headers.has('access-control-request-method');
	const response = isPreflight ? new Response(null, { status: 204 }) : await resolve(event);

	response.headers.set('x-request-id', event.locals.requestId);
	response.headers.set('cache-control', 'no-store');
	response.headers.append('vary', 'Origin');
	const origin = request.headers.get('origin');
	if (origin && allowedOrigins.includes(origin)) {
		response.headers.set('access-control-allow-origin', origin);
		response.headers.set('access-control-allow-methods', 'GET, POST, PATCH, DELETE');
		response.headers.set(
			'access-control-allow-headers',
			'Authorization, Content-Type, Idempotency-Key'
		);
		response.headers.set(
			'access-control-expose-headers',
			'Location, Retry-After, RateLimit, X-Request-Id'
		);
		response.headers.set('access-control-max-age', '600');
	}
	// One line per request, so the id a caller quotes leads somewhere. No query: it can hold user data.
	console.log(
		JSON.stringify({
			requestId: event.locals.requestId,
			method: request.method,
			path: event.url.pathname,
			status: response.status,
			ms: Math.round(performance.now() - started)
		})
	);
	return response;
};

const handleBetterAuth: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });

	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;
	}

	return svelteKitHandler({ event, resolve, auth, building });
};

export const handle: Handle = (input) =>
	/^\/api\/v\d+\//.test(input.event.url.pathname) ? handleApi(input) : handleBetterAuth(input);
