import { z } from 'zod';
import { pl } from './i18n/pl.ts';

// Shared validation schemas (server actions and CLI). Messages come from the i18n dictionary.

export const PASSWORD_MIN_LENGTH = 10;
// argon2 accepts long inputs, but there is no reason to hash megabytes of text.
export const PASSWORD_MAX_LENGTH = 256;

export const usernameSchema = z
	.string()
	.trim()
	.toLowerCase()
	.regex(/^[a-z0-9._-]{3,32}$/, pl.validation.username);

export const displayNameSchema = z
	.string()
	.trim()
	.min(1, pl.validation.displayNameRequired)
	.max(64, pl.validation.displayNameTooLong);

export const passwordSchema = z
	.string()
	.min(PASSWORD_MIN_LENGTH, pl.validation.passwordTooShort)
	.max(PASSWORD_MAX_LENGTH, pl.validation.passwordTooLong);
