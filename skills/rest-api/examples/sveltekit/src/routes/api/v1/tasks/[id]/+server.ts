import { json } from '@sveltejs/kit';
import type { RequestEvent } from './$types';
import { readJson } from '#lib/server/api/body.ts';
import { api, notAllowed } from '#lib/server/api/handler.ts';
import { deleteTask, getTask, TaskChanges, updateTask } from '#lib/server/tasks/tasks.ts';

export const GET = api('tasks:read', async ({ params }: RequestEvent, { ownerId }) =>
	json(await getTask(ownerId, params.id))
);

export const PATCH = api('tasks:write', async ({ params, request }: RequestEvent, { ownerId }) => {
	const { input } = await readJson(request, TaskChanges);
	return json(await updateTask(ownerId, params.id, input));
});

export const DELETE = api('tasks:write', async ({ params }: RequestEvent, { ownerId }) => {
	await deleteTask(ownerId, params.id);
	return new Response(null, { status: 204 });
});

export const fallback = notAllowed('GET', 'PATCH', 'DELETE');
