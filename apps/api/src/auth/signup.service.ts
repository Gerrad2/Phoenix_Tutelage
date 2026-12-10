/**
 * Sign-up service
 *
 * Creates an account, or does nothing visible if the email is already in use.
 * Both cases return the SAME reply, so nobody can use this form to find out
 * which emails have accounts.
 */

import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { pool } from '../db';
import { hashPassword } from './password';
import { sendExistingAccountNotice, sendSignupEmail } from './mailer';

// The reply for every valid sign-up request, whatever happened inside.
export const SIGNUP_REPLY = {
    ok: true,
    message: 'Check your email to confirm your account.',
} as const;

@Injectable()
export class SignupService {
    private readonly logger = new Logger(SignupService.name);

    // email: already trimmed and checked by the controller. password: already length-checked.
    async signup(email: string, password: string): Promise<typeof SIGNUP_REPLY> {
        // Hash the password on BOTH paths before touching the database.
        // The new-account path and the existing-account path then take about the same time,
        // so a timing difference cannot reveal which emails exist.
        const passwordHash = await hashPassword(password);

        // The confirmation secret. Only its fingerprint (hash) is stored; the raw value goes in the email.
        const rawToken = randomBytes(32).toString('base64url');
        const tokenHash = createHash('sha256').update(rawToken).digest('hex');

        // One database connection for the whole sign-up, so the steps succeed or fail together.
        const client = await pool.connect();
        try {
            await client.query('begin');

            // Is this email already in use? The email column is case-insensitive (citext),
            // so "Name@Mail.com" and "name@mail.com" are treated as the same address.
            const existing = await client.query('select id from public.auth_users where email = $1', [email]);

            if ((existing.rowCount ?? 0) > 0) {
                // Existing account: create nothing. Close the transaction, then tell the owner.
                await client.query('commit');
                // "void" + catch: the notice sends in the background, so this reply is not slowed down.
                void sendExistingAccountNotice(email).catch((err) =>
                    this.logger.error('Could not send existing-account notice', err),
                );
                return SIGNUP_REPLY;
            }

            // New account: the user row, then the password, then the confirmation link. All or nothing.
            const user = await client.query<{ id: string }>(
                'insert into public.auth_users (email) values ($1) returning id',
                [email],
            );
            const userId = user.rows[0]!.id;

            await client.query(
                'insert into public.auth_credentials (user_id, password_hash) values ($1, $2)',
                [userId, passwordHash],
            );

            // The link is valid for 24 hours. The database rule rejects anything longer.
            await client.query(
                `insert into public.auth_email_verifications
           (user_id, token_hash, purpose, target_email, expires_at)
         values ($1, $2, 'signup', $3, now() + interval '24 hours')`,
                [userId, tokenHash, email],
            );

            await client.query('commit');

            void sendSignupEmail(email, rawToken).catch((err) =>
                this.logger.error('Could not send confirmation email', err),
            );
            return SIGNUP_REPLY;
        } catch (err: unknown) {
            await client.query('rollback');

            // 23505 = unique violation. Two sign-ups for the same email at the same moment:
            // the second one loses the race. It gets the same reply as any other duplicate.
            if (typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505') {
                return SIGNUP_REPLY;
            }
            throw err;
        } finally {
            client.release();
        }
    }
}