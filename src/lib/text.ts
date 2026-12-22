// Text helpers shared by server and UI.

// Letters that Unicode NFD does not decompose into base letter + accent.
const EXTRA_FOLDS: Record<string, string> = {
	ł: 'l',
	Ł: 'l',
	ø: 'o',
	Ø: 'o',
	đ: 'd',
	Đ: 'd',
	ß: 'ss'
};

/** Lowercase, remove diacritics, keep only letters/digits separated by single spaces. */
export function foldText(value: string): string {
	return value
		.replace(/[łŁøØđĐß]/g, (ch) => EXTRA_FOLDS[ch] ?? ch)
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();
}
