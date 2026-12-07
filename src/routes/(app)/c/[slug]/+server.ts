import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old category view (before ADR-020): /c/<slug>?scope=all -> /catalog/<slug>, else /mine/<slug>.
// Other parameters (filters) are kept. The target pages check the session themselves.
export const GET: RequestHandler = ({ params, url }) => {
	const query = new URLSearchParams(url.searchParams);
	const scope = query.get('scope');
	query.delete('scope');
	const base = scope === 'all' ? '/catalog' : '/mine';
	const rest = query.toString();
	redirect(301, `${base}/${encodeURIComponent(params.slug)}${rest ? `?${rest}` : ''}`);
};
