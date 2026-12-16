import type { LayoutServerLoad } from './$types';

// Every page, including the login and error pages, gets the active locale.
export const load: LayoutServerLoad = ({ locals }) => ({ locale: locals.locale });
