import type { RequestEvent, RequestHandler } from '@sveltejs/kit';
import { DrizzleQueryError } from 'drizzle-orm';
import { authenticate, type Caller, type Scope } from './auth.ts';
import { spend } from './limit.ts';
import { Problem } from './problem.ts';

/** Login, limit and scope in one place. Rule: every route in `routes/api/v1/` uses it. */
export function api<Event extends RequestEvent>(
	scope: Scope,
	run: (event: Event, caller: Caller) => Promise<Response>
) {
	return async (event: Event) => {
		let limitHeaders: Record<string, string> = {};
		let response: Response;
		try {
			const caller = await authenticate(event.request);
			limitHeaders = await spend(caller.limitId);
			if (!caller.scopes.includes(scope)) {
				throw new Problem('forbidden', { detail: `It needs the scope ${scope}.` });
			}
			response = await run(event, caller);
		} catch (error) {
			response = toProblem(error, event).toResponse(event.locals.requestId);
		}
		for (const [name, value] of Object.entries(limitHeaders)) response.headers.set(name, value);
		return response;
	};
}

/** Logs what it does not recognise and tells the caller nothing about it. */
function toProblem(error: unknown, event: RequestEvent) {
	if (error instanceof Problem) return error;
	console.error('request failed', {
		requestId: event.locals.requestId,
		method: event.request.method,
		route: event.route.id,
		// Drizzle's own message contains the query values, so user data would end up in the logs
		error: error instanceof DrizzleQueryError ? error.cause : error
	});
	return new Problem('internal');
}

/** `export const fallback = notAllowed('GET', 'POST')`, or SvelteKit answers 405 in plain text. */
export function notAllowed(...methods: string[]): RequestHandler {
	return ({ locals }) =>
		new Problem('method-not-allowed', { headers: { allow: methods.join(', ') } }).toResponse(
			locals.requestId
		);
}
