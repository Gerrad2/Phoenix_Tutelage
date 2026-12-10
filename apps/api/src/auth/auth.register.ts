import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { pool } from '../db';

// Argon2id params. Stored per row so we can raise them later.
const ARGON = {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
} as const;

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

export async function register(email: string, password: string): Promise<void> {
    // Hash first, even for existing emails, so timing does not reveal who signed up.
    const passwordHash = await argon2.hash(password, ARGON);
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const client = await pool.connect();
    try {
        await client.query('begin');

        const user = await client.query<{ id: string }>(
            `insert into auth_users (email, status)
       values ($1, 'pending_verification')
       on conflict (email) do nothing
       returning id`,
            [email],
        );

        // Existing email: stop quietly. Caller sends the same generic response.
        if (user.rowCount === 0) {
            await client.query('commit');
            return;
        }
        const userId = user.rows[0]!.id;

        await client.query(
            `insert into auth_credentials
         (user_id, password_hash, algorithm, memory_kib, iterations, parallelism, password_changed_at)
       values ($1, $2, 'argon2id', $3, $4, $5, now())`,
            [userId, passwordHash, ARGON.memoryCost, ARGON.timeCost, ARGON.parallelism],
        );

        await client.query(
            `insert into auth_email_verifications
         (user_id, token_hash, purpose, target_email, expires_at, last_sent_at)
       values ($1, $2, 'signup', $3, $4, now())`,
            [userId, tokenHash, email, new Date(Date.now() + VERIFY_TTL_MS)],
        );

        await client.query('commit');
        // TODO(to-build): send verification email with `token`. Never log the token or password.
    } catch (err) {
        await client.query('rollback');
        throw err;
    } finally {
        client.release();
    }
}