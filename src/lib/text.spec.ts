import { describe, expect, it } from 'vitest';
import { foldText } from './text.ts';

describe('foldText', () => {
	it.each([
		['Żółw', 'zolw'],
		['  Łódź   i  Gęś ', 'lodz i ges'],
		['Wiedźmin 3: Dziki Gon', 'wiedzmin 3 dziki gon'],
		['The Lord of the Rings — The Two Towers', 'the lord of the rings the two towers'],
		['Amélie', 'amelie'],
		['!!!', '']
	])('%j -> %j', (input, expected) => {
		expect(foldText(input)).toBe(expected);
	});
});
