// Locale selection. The active locale comes from the `locale` cookie, then from Accept-Language,
// and falls back to Polish (ADR-027). Server code reads `locals.locale`, components `page.data.locale`.
import { en } from './en.ts';
import { pl } from './pl.ts';
import type { Messages } from './types.ts';

export type { Messages } from './types.ts';

export const LOCALES = ['pl', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'pl';
export const LOCALE_COOKIE = 'locale';

/** BCP 47 tags for `Intl` formatting. English uses British conventions (day before month, 24 h). */
export const INTL_LOCALE: Record<Locale, string> = { pl: 'pl-PL', en: 'en-GB' };

const DICTIONARIES: Record<Locale, Messages> = { pl, en };

export function isLocale(value: unknown): value is Locale {
	return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function messages(locale: Locale): Messages {
	return DICTIONARIES[locale];
}

/** First supported language from an Accept-Language header, by quality; DEFAULT_LOCALE otherwise. */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
	if (!acceptLanguage) return DEFAULT_LOCALE;
	const ranges = acceptLanguage
		.split(',')
		.map((part, index) => {
			const [tag = '', ...params] = part.trim().split(';');
			const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
			const quality = q === undefined ? 1 : Number(q.slice(2));
			return { language: tag.trim().toLowerCase().split('-')[0] ?? '', quality, index };
		})
		.filter((r) => Number.isFinite(r.quality) && r.quality > 0)
		.sort((a, b) => b.quality - a.quality || a.index - b.index);
	return ranges.map((r) => r.language).find(isLocale) ?? DEFAULT_LOCALE;
}

/** Locale from the cookie value if it is a supported one, else negotiated from Accept-Language. */
export function resolveLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
	return isLocale(cookie) ? cookie : negotiateLocale(acceptLanguage);
}
