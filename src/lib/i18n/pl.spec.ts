import { describe, expect, it } from 'vitest';
import { pl } from './pl.ts';

function leaves(value: unknown, path = 'pl'): Array<[string, unknown]> {
	if (value !== null && typeof value === 'object') {
		return Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}.${key}`));
	}
	return [[path, value]];
}

describe('pl dictionary', () => {
	it('contains only non-empty strings or message functions', () => {
		for (const [path, value] of leaves(pl)) {
			const text = typeof value === 'function' ? value('x', 'y') : value;
			expect(typeof text, path).toBe('string');
			expect((text as string).trim(), path).not.toBe('');
		}
	});
});
