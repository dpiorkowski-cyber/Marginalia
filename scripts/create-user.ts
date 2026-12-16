// CLI: `pnpm user:create` - interactive account creation. The first account becomes an admin.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import type { ZodType } from 'zod';
import { pl } from '../src/lib/i18n/pl.ts';
import { hashPassword } from '../src/lib/server/auth/password.ts';
import { DEFAULT_DATABASE_PATH, openDatabase } from '../src/lib/server/db/client.ts';
import { countUsers, createUser, getUserByUsername } from '../src/lib/server/repo/users.ts';
import { formSchemas } from '../src/lib/validation.ts';

// The CLI stays Polish (ADR-027).
const t = pl.cli.createUser;
const schemas = formSchemas(pl);

// Output stream that can be muted while a password is typed.
let muted = false;
const output = new Writable({
	write(chunk, _encoding, callback) {
		if (!muted) process.stdout.write(chunk);
		callback();
	}
});
const rl = createInterface({ input: process.stdin, output, terminal: true });

async function ask(question: string): Promise<string> {
	return rl.question(question);
}

async function askSecret(question: string): Promise<string> {
	process.stdout.write(question);
	muted = true;
	try {
		return await rl.question('');
	} finally {
		muted = false;
		process.stdout.write('\n');
	}
}

async function askValid<T>(prompt: () => Promise<string>, schema: ZodType<T>): Promise<T> {
	for (;;) {
		const result = schema.safeParse(await prompt());
		if (result.success) return result.data;
		console.error(result.error.issues[0]?.message ?? pl.errors.generic);
	}
}

async function main(): Promise<void> {
	if (!process.stdin.isTTY) {
		console.error(t.noTty);
		process.exitCode = 1;
		return;
	}

	const db = openDatabase(process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH);
	try {
		const hasUsersTable = db.$client
			.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'")
			.get();
		if (!hasUsersTable) {
			console.error(t.noMigrations);
			process.exitCode = 1;
			return;
		}

		console.log(t.title);
		if (countUsers(db) === 0) console.log(t.firstUserIsAdmin);

		let username: string;
		for (;;) {
			username = await askValid(() => ask(t.username), schemas.username);
			if (!getUserByUsername(db, username)) break;
			console.error(t.usernameTaken);
		}
		const displayName = await askValid(() => ask(t.displayName), schemas.displayName);

		let password: string;
		for (;;) {
			password = await askValid(() => askSecret(t.password), schemas.password);
			if ((await askSecret(t.confirmPassword)) === password) break;
			console.error(pl.validation.passwordsDiffer);
		}

		const user = createUser(db, {
			username,
			displayName,
			passwordHash: await hashPassword(password)
		});
		console.log(t.created(user.username, user.role));
	} finally {
		rl.close();
		db.$client.close();
	}
}

await main();
