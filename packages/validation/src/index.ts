import { z } from 'zod';

/** Email: trimmed, lower-cased, valid format, max 254 characters (RFC 5321 limit). */
export const emailSchema = z.string().trim().toLowerCase().email().max(254);

/** Password: minimum 8 characters, per the approved policy. Strength checks come with auth. */
export const passwordSchema = z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(256);

export const uuidSchema = z.string().uuid();