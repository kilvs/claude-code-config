import type { RequestHandler } from './$types';
import { Problem } from '#lib/server/api/problem.ts';

// Without this, an unknown API address answers with the HTML error page.
export const fallback: RequestHandler = ({ locals }) =>
	new Problem('not-found').toResponse(locals.requestId);
