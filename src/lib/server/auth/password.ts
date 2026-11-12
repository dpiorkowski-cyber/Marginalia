import { hash, verify } from '@node-rs/argon2';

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
