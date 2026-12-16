// See https://svelte.dev/docs/kit/types#app.d.ts
import type { Locale } from '#lib/i18n/index.ts';
import type { SessionInfo, SessionUser } from '#lib/server/auth/session.ts';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			user: SessionUser | null;
			session: SessionInfo | null;
			locale: Locale;
		}
		interface PageData {
			locale: Locale;
		}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
