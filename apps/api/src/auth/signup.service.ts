/**
 * Phoenix Tutelage — Signup Service
 *
 * Handles:
 * 1. New account registration.
 * 2. Existing accounts awaiting email verification.
 * 3. Existing verified or unavailable accounts.
 */

import {
    Injectable,
    Logger,
    ConflictException,
    ServiceUnavailableException,
} from '@nestjs/common';

import { createHash, randomBytes } from 'crypto';
import { pool } from '../db';
import { hashPassword } from './password';
import { sendSignupEmail } from './mailer';

export type SignupAccountType = 'student' | 'tutor';

export type SignupResult =
    | {
        ok: true;
        status: 'created';
        message: string;
    }
    | {
        ok: true;
        status: 'verification_resent';
        message: string;
    }
    | {
        ok: false;
        status: 'already_exists';
        message: string;
    };

@Injectable()
export class SignupService {
    private readonly logger = new Logger(SignupService.name);

    async signup(
        email: string,
        password: string,
        displayName: string,
        accountType: SignupAccountType,
        dateOfBirth: string,
    ): Promise<SignupResult> {

        // -----------------------------------------
        // 1. Validate registration details
        // -----------------------------------------

        const cleanEmail = email.trim().toLowerCase();
        const cleanName = displayName.trim();

        if (!cleanName || cleanName.length > 60) {
            throw new Error(
                'Display name must be between 1 and 60 characters.',
            );
        }

        if (accountType !== 'student' && accountType !== 'tutor') {
            throw new Error('Invalid account type.');
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
            throw new Error('Invalid date of birth.');
        }

        const year = Number(dateOfBirth.slice(0, 4));
        const month = Number(dateOfBirth.slice(5, 7));
        const day = Number(dateOfBirth.slice(8, 10));

        const parsedDate = new Date(
            Date.UTC(year, month - 1, day),
        );

        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day ||
            parsedDate.getTime() > Date.now()
        ) {
            throw new Error('Invalid date of birth.');
        }

        // -----------------------------------------
        // 2. Prepare transaction data
        // -----------------------------------------

        const client = await pool.connect();

        let rawToken: string | null = null;
        let emailToSend: string | null = null;

        let response: SignupResult;

        try {
            await client.query('BEGIN');

            // -----------------------------------------
            // 3. Check for an existing account
            // -----------------------------------------

            const existing = await client.query<{
                id: string;
                email: string;
                status: string;
                email_verified_at: Date | null;
                deleted_at: Date | null;
            }>(
                `SELECT
                    id,
                    email,
                    status,
                    email_verified_at,
                    deleted_at
                 FROM public.auth_users
                 WHERE email = $1
                 FOR UPDATE`,
                [cleanEmail],
            );

            if ((existing.rowCount ?? 0) > 0) {
                const user = existing.rows[0]!;

                // -----------------------------------------
                // 4. Existing pending account
                // -----------------------------------------

                if (
                    user.status === 'pending_verification' &&
                    user.email_verified_at === null &&
                    user.deleted_at === null
                ) {
                    rawToken = randomBytes(32).toString('base64url');

                    const tokenHash = createHash('sha256')
                        .update(rawToken)
                        .digest('hex');

                    // Invalidate previous unused signup tokens.
                    await client.query(
                        `UPDATE public.auth_email_verifications
                         SET used_at = NOW()
                         WHERE user_id = $1
                           AND purpose = 'signup'
                           AND used_at IS NULL`,
                        [user.id],
                    );

                    // Create a fresh verification token.
                    await client.query(
                        `INSERT INTO public.auth_email_verifications
                            (
                                user_id,
                                token_hash,
                                purpose,
                                target_email,
                                expires_at
                            )
                         VALUES (
                            $1,
                            $2,
                            'signup',
                            $3,
                            NOW() + INTERVAL '5 minutes'
                         )`,
                        [
                            user.id,
                            tokenHash,
                            user.email,
                        ],
                    );

                    emailToSend = user.email;

                    response = {
                        ok: true,
                        status: 'verification_resent',
                        message:
                            'Your account already exists but has not been verified. A new verification link is being sent to your email.',
                    };
                } else {
                    // -----------------------------------------
                    // 5. Existing verified or unavailable account
                    // -----------------------------------------

                    response = {
                        ok: false,
                        status: 'already_exists',
                        message:
                            'An account with this email already exists. Please sign in instead.',
                    };
                }
            } else {

                // -----------------------------------------
                // 6. Create a new account
                // -----------------------------------------

                const passwordHash = await hashPassword(password);

                rawToken = randomBytes(32).toString('base64url');

                const tokenHash = createHash('sha256')
                    .update(rawToken)
                    .digest('hex');

                // Create authentication account.
                const user = await client.query<{ id: string }>(
                    `INSERT INTO public.auth_users (email)
                     VALUES ($1)
                     RETURNING id`,
                    [cleanEmail],
                );

                const userId = user.rows[0]!.id;

                // Save password.
                await client.query(
                    `INSERT INTO public.auth_credentials
                        (user_id, password_hash)
                     VALUES ($1, $2)`,
                    [userId, passwordHash],
                );

                // Create profile.
                await client.query(
                    `INSERT INTO public.user_profiles
                        (user_id, display_name, date_of_birth)
                     VALUES ($1, $2, $3)`,
                    [
                        userId,
                        cleanName,
                        dateOfBirth,
                    ],
                );

                // Assign public signup role.
                await client.query(
                    `INSERT INTO public.user_roles
                        (user_id, role_name, reason)
                     VALUES ($1, $2, $3)`,
                    [
                        userId,
                        accountType,
                        'Assigned during self-service registration',
                    ],
                );

                // Create verification record.
                await client.query(
                    `INSERT INTO public.auth_email_verifications
                        (
                            user_id,
                            token_hash,
                            purpose,
                            target_email,
                            expires_at
                        )
                     VALUES (
                        $1,
                        $2,
                        'signup',
                        $3,
                        NOW() + INTERVAL '5 minutes'
                     )`,
                    [
                        userId,
                        tokenHash,
                        cleanEmail,
                    ],
                );

                emailToSend = cleanEmail;

                response = {
                    ok: true,
                    status: 'created',
                    message:
                        'Your account has been created. Check your email to verify your account.',
                };
            }

            await client.query('COMMIT');

        } catch (error: unknown) {
            await client.query('ROLLBACK');

            if (
                typeof error === 'object' &&
                error !== null &&
                (error as { code?: string }).code === '23505'
            ) {
                throw new ConflictException(
                    'An account with this email already exists. Please try signing in.',
                );
            }

            throw error;

        } finally {
            client.release();
        }

        // -----------------------------------------
        // 7. Send verification email
        // -----------------------------------------

        if (rawToken && emailToSend) {
            try {
                await sendSignupEmail(emailToSend, rawToken);

            } catch (error: unknown) {
                this.logger.error(
                    `Verification email delivery failed for ${emailToSend}`,
                    error instanceof Error
                        ? error.stack
                        : String(error),
                );

                throw new ServiceUnavailableException(
                    'Your account information has been saved, but we could not send the verification email. Please try requesting another verification link shortly.',
                );
            }
        }

        return response!;
    }
}