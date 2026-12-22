import { hash, verify } from '@node-rs/argon2';
import { randomInt } from 'node:crypto';

// No look-alike characters (0/O, 1/l/I), so a temporary password can be dictated or retyped.
const TEMP_PASSWORD_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 16 random characters (~93 bits), given to a user by an admin and replaced on first login. */
export function generateTemporaryPassword(length = 16): string {
	let out = '';
	for (let i = 0; i < length; i++)
		out += TEMP_PASSWORD_ALPHABET[randomInt(TEMP_PASSWORD_ALPHABET.length)];
	return out;
}

// argon2id (the library default) with OWASP-recommended parameters: 19 MiB memory, 2 iterations.
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export function hashPassword(password: string): Promise<string> {
	return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
	try {
		return await verify(passwordHash, password);
	} catch {
		// Malformed hash: treat as a failed verification instead of leaking an error.
		return false;
	}
}
