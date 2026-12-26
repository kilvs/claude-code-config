import type { User, Session } from 'better-auth';

declare global {
	namespace App {
		interface Locals {
			user?: User;
			session?: Session;
			/** Set in hooks.server.ts for API requests only. */
			requestId: string;
		}
	}
}

export {};
