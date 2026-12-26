const kinds = {
	'invalid-request': [400, 'The request could not be read'],
	unauthenticated: [401, 'Authentication is required'],
	forbidden: [403, 'This key may not do that'],
	'not-found': [404, 'Not found'],
	'method-not-allowed': [405, 'This address does not support that method'],
	'body-too-large': [413, 'The body is too large'],
	'unsupported-media-type': [415, 'Send JSON'],
	'validation-failed': [422, 'Some fields are not valid'],
	'idempotency-key-reused': [422, 'This Idempotency-Key was used for a different request'],
	'rate-limited': [429, 'Too many requests'],
	internal: [500, 'Something went wrong on our side']
} as const;

export type FieldError = { pointer: string; detail: string };
type Extra = { detail?: string; errors?: FieldError[]; headers?: Record<string, string> };

/** Throw this anywhere in an API route. It becomes the one error format of the API (RFC 9457). */
export class Problem extends Error {
	constructor(
		readonly kind: keyof typeof kinds,
		readonly extra: Extra = {}
	) {
		super(kind);
	}

	toResponse(requestId: string) {
		const [status, title] = kinds[this.kind];
		const { detail, errors, headers } = this.extra;
		return Response.json(
			{
				type: `https://example.com/problems/${this.kind}`,
				title,
				status,
				detail,
				requestId,
				errors
			},
			{ status, headers: { ...headers, 'content-type': 'application/problem+json' } }
		);
	}
}
