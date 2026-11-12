import { error } from '@sveltejs/kit';
import { pl } from '../i18n/pl.ts';

/** Parses a positive integer route parameter, answering 404 for anything else. */
export function parseIdParam(raw: string): number {
	const id = Number(raw);
	if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id <= 0) error(404, pl.errors.notFound);
	return id;
}
