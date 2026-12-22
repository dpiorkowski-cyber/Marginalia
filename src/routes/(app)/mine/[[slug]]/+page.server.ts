import { loadBrowsePage } from '#lib/server/browse-page.ts';
import type { PageServerLoad } from './$types';

/** "Moje dzieła": the viewer's engagements, tab per category. */
export const load: PageServerLoad = (event) => loadBrowsePage(event, 'mine');
