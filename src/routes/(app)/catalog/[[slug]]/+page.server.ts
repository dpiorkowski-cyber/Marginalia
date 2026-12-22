import { loadBrowsePage } from '#lib/server/browse-page.ts';
import type { PageServerLoad } from './$types';

/** "Wszystkie dzieła": every visible work in the shared catalog, tab per category. */
export const load: PageServerLoad = (event) => loadBrowsePage(event, 'all');
