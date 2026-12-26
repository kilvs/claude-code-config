import { json } from '@sveltejs/kit';
import { readJson } from '#lib/server/api/body.ts';
import { api, notAllowed } from '#lib/server/api/handler.ts';
import { once } from '#lib/server/api/once.ts';
import { createTask, listTasks, NewTask } from '#lib/server/tasks/tasks.ts';

export const GET = api('tasks:read', async ({ url }, { ownerId }) =>
	json(await listTasks(ownerId, url.searchParams))
);

export const POST = api('tasks:write', async ({ request }, caller) => {
	const { raw, input } = await readJson(request, NewTask);
	return once(request, caller, raw, async (tx) => {
		const value = await createTask(tx, caller.ownerId, input);
		return { location: `/api/v1/tasks/${value.id}`, value };
	});
});

export const fallback = notAllowed('GET', 'POST');
