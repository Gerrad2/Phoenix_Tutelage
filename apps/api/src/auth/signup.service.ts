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

export type SignupAccountType = 'student' | 'tutor';

// The reply for every valid sign-up request, whatever happened inside.
export const SIGNUP_REPLY = {
    ok: true,
    message: 'Check your email to confirm your account.',
} as const;

@Injectable()
export class SignupService {
    private readonly logger = new Logger(SignupService.name);

    async signup(
        email: string,
        password: string,
        displayName: string,
        accountType: SignupAccountType,
        dateOfBirth: string,
    ): Promise<typeof SIGNUP_REPLY> {

        // Validate values again at the service boundary.
        const cleanName = displayName.trim();

        if (!cleanName || cleanName.length > 60) {
            throw new Error('Display name must be between 1 and 60 characters.');
        }

        if (accountType !== 'student' && accountType !== 'tutor') {
            throw new Error('Invalid account type.');
        }

        // Validate date of birth.
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
            throw new Error('Invalid date of birth.');
        }

        const year = Number(dateOfBirth.slice(0, 4));
        const month = Number(dateOfBirth.slice(5, 7));
        const day = Number(dateOfBirth.slice(8, 10));

        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day ||
            parsedDate.getTime() > Date.now()
        ) {
            throw new Error('Invalid date of birth.');
        }

        // Hash the password on BOTH paths to reduce timing-based email enumeration.
        const passwordHash = await hashPassword(password);

        // Generate a confirmation token. Only its hash is stored.
        const rawToken = randomBytes(32).toString('base64url');
        const tokenHash = createHash('sha256')
            .update(rawToken)
            .digest('hex');

        const client = await pool.connect();

        try {
            await client.query('begin');

            // Check whether the email already exists.
            const existing = await client.query(
                'select id from public.auth_users where email = $1',
                [email],
            );

            if ((existing.rowCount ?? 0) > 0) {
                await client.query('commit');

                void sendExistingAccountNotice(email).catch((err) =>
                    this.logger.error(
                        'Could not send existing-account notice',
                        err,
                    ),
                );

                return SIGNUP_REPLY;
            }

            // 1. Create the authentication account.
            const user = await client.query<{ id: string }>(
                `insert into public.auth_users (email)
                 values ($1)
                 returning id`,
                [email],
            );

            const userId = user.rows[0]!.id;

            // 2. Save the password hash.
            await client.query(
                `insert into public.auth_credentials
                    (user_id, password_hash)
                 values ($1, $2)`,
                [userId, passwordHash],
            );

            // 3. Create the user's profile and save date of birth.
            await client.query(
                `insert into public.user_profiles
                    (user_id, display_name, date_of_birth)
                 values ($1, $2, $3)`,
                [userId, cleanName, dateOfBirth],
            );

            // 4. Assign the selected public signup role.
            // Public signup cannot assign moderator or administrator roles.
            await client.query(
                `insert into public.user_roles
                    (user_id, role_name, reason)
                 values ($1, $2, $3)`,
                [
                    userId,
                    accountType,
                    'Assigned during self-service registration',
                ],
            );

            // 5. Create the email verification record.
            await client.query(
                `insert into public.auth_email_verifications
                    (user_id, token_hash, purpose, target_email, expires_at)
                 values ($1, $2, 'signup', $3, now() + interval '5 minutes')`,
                [userId, tokenHash, email],
            );

            // Commit everything together.
            await client.query('commit');

            // Send the verification email in the background.
            void sendSignupEmail(email, rawToken).catch((err) =>
                this.logger.error(
                    'Could not send confirmation email',
                    err,
                ),
            );

            return SIGNUP_REPLY;

        } catch (err: unknown) {
            await client.query('rollback');

            // Handle simultaneous registrations for the same email.
            if (
                typeof err === 'object' &&
                err !== null &&
                (err as { code?: string }).code === '23505'
            ) {
                return SIGNUP_REPLY;
            }

            throw err;

        } finally {
            client.release();
        }
    }
}