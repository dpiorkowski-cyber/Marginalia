import type { pl } from './pl.ts';

/** Turns the literal types of the `as const` Polish dictionary into plain strings, keeping its shape. */
type Widen<T> = T extends string
	? string
	: T extends (...args: infer A) => infer R
		? (...args: A) => Widen<R>
		: T extends readonly (infer U)[]
			? readonly Widen<U>[]
			: { readonly [K in keyof T]: Widen<T[K]> };

/** Shape every dictionary must have: the Polish one is the reference, a missing key is a type error. */
export type Messages = Widen<typeof pl>;
