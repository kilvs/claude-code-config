import * as v from 'valibot';
import { Problem } from './problem.ts';

/** Reads and checks a JSON body. Returns the raw text too, for the idempotency fingerprint. */
export async function readJson<Schema extends v.GenericSchema>(request: Request, schema: Schema) {
	if (
		request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
	) {
		throw new Problem('unsupported-media-type', {
			detail: 'Set Content-Type to application/json.'
		});
	}
	const raw = await request.text().catch((error: unknown) => {
		// adapter-node stops reading at BODY_SIZE_LIMIT (512 KB unless changed)
		if ((error as { status?: number }).status === 413) throw new Problem('body-too-large');
		throw error;
	});
	let sent: unknown;
	try {
		sent = JSON.parse(raw);
	} catch {
		throw new Problem('invalid-request', { detail: 'The body is not valid JSON.' });
	}
	const result = v.safeParse(schema, sent);
	if (!result.success) {
		throw new Problem('validation-failed', { errors: result.issues.map(toFieldError) });
	}
	return { raw, input: result.output };
}

function toFieldError(issue: v.BaseIssue<unknown>) {
	const path = issue.path?.map((step) =>
		String(step.key).replaceAll('~', '~0').replaceAll('/', '~1')
	);
	const isUnknown = issue.type === 'strict_object' && issue.expected === 'never';
	const detail = isUnknown ? 'is not a field of this request' : issue.message;
	return { pointer: ['#', ...(path ?? [])].join('/'), detail };
}
