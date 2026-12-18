import {
    BadRequestException,
    Injectable,
    InternalServerErrorException,
} from '@nestjs/common';

import {
    createHash,
    randomBytes,
} from 'crypto';

import { pool } from '../db';
import { hashPassword } from './password';
import { OtpService } from './otp.service';

@Injectable()
export class PasswordResetService {
    constructor(
        private readonly otpService: OtpService,
    ) { }

    /**
     * Verify the password-reset OTP and issue a temporary reset grant.
     *
     * The raw grant is returned once.
     * Only its SHA-256 hash is stored in the database.
     */
    async verifyResetOtp(
        email: string,
        code: string,
    ): Promise<{
        ok: boolean;
        resetGrant: string;
        expiresIn: number;
    }> {

        const cleanEmail = String(email ?? '')
            .trim()
            .toLowerCase();

        if (
            !cleanEmail ||
            cleanEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            throw new BadRequestException(
                'Invalid or expired OTP.',
            );
        }

        if (!/^\d{6}$/.test(code)) {
            throw new BadRequestException(
                'Invalid or expired OTP.',
            );
        }

        // Generate a high-entropy temporary grant.
        const resetGrant = randomBytes(32).toString('base64url');

        // Store only the hash of the grant.
        const grantHash = createHash('sha256')
            .update(resetGrant)
            .digest('hex');

        const client = await pool.connect();

        let transactionFinished = false;

        try {
            await client.query('BEGIN');

            // Lock the account while verifying the OTP.
            const userResult = await client.query(
                `
                SELECT
                    id,
                    status,
                    email_verified_at,
                    deleted_at
                FROM public.auth_users
                WHERE email = $1
                FOR UPDATE
                `,
                [cleanEmail],
            );

            if ((userResult.rowCount ?? 0) === 0) {
                await client.query('ROLLBACK');
                transactionFinished = true;

                throw new BadRequestException(
                    'Invalid or expired OTP.',
                );
            }

            const user = userResult.rows[0];

            if (
                user.status !== 'active' ||
                user.email_verified_at === null ||
                user.deleted_at !== null
            ) {
                await client.query('ROLLBACK');
                transactionFinished = true;

                throw new BadRequestException(
                    'Invalid or expired OTP.',
                );
            }

            // Verify and consume the OTP.
            const otpValid =
                await this.otpService.verifyOtpInTransaction(
                    client,
                    user.id,
                    'password_reset',
                    code,
                );

            if (!otpValid) {
                // Commit so incorrect-attempt counters are preserved.
                await client.query('COMMIT');
                transactionFinished = true;

                throw new BadRequestException(
                    'Invalid or expired OTP.',
                );
            }

            // Invalidate any previously issued reset grant.
            await client.query(
                `
                UPDATE public.auth_password_resets
                SET used_at = now()
                WHERE user_id = $1
                  AND used_at IS NULL
                `,
                [user.id],
            );

            // Create a new grant that expires after 10 minutes.
            await client.query(
                `
                INSERT INTO public.auth_password_resets (
                    user_id,
                    token_hash,
                    expires_at
                )
                VALUES (
                    $1,
                    $2,
                    now() + interval '10 minutes'
                )
                `,
                [user.id, grantHash],
            );

            await client.query('COMMIT');
            transactionFinished = true;

            return {
                ok: true,
                resetGrant,
                expiresIn: 600,
            };

        } catch (error) {
            if (!transactionFinished) {
                await client.query('ROLLBACK');
            }

            throw error;

        } finally {
            client.release();
        }
    }

    /**
     * Complete the password reset using the temporary grant.
     *
     * The grant is single-use.
     * All existing sessions are revoked after a successful reset.
     */
    async completePasswordReset(
        resetGrant: string,
        newPassword: string,
    ): Promise<{
        ok: boolean;
        message: string;
    }> {

        if (
            typeof resetGrant !== 'string' ||
            !/^[A-Za-z0-9_-]{43}$/.test(resetGrant)
        ) {
            throw new BadRequestException(
                'Invalid or expired reset session.',
            );
        }

        if (
            typeof newPassword !== 'string' ||
            newPassword.length < 8 ||
            newPassword.length > 128
        ) {
            throw new BadRequestException(
                'Password must be between 8 and 128 characters.',
            );
        }

        // Hash the new password before opening the transaction.
        const newPasswordHash = await hashPassword(newPassword);

        // Hash the submitted grant for database lookup.
        const grantHash = createHash('sha256')
            .update(resetGrant)
            .digest('hex');

        const client = await pool.connect();

        let transactionFinished = false;

        try {
            await client.query('BEGIN');

            // Lock both the grant and account.
            const grantResult = await client.query(
                `
                SELECT
                    r.id AS reset_id,
                    r.user_id,
                    r.used_at,
                    r.expires_at > now() AS is_valid_time,
                    u.status,
                    u.email_verified_at,
                    u.deleted_at
                FROM public.auth_password_resets r
                JOIN public.auth_users u
                    ON u.id = r.user_id
                WHERE r.token_hash = $1
                FOR UPDATE OF r, u
                `,
                [grantHash],
            );

            if ((grantResult.rowCount ?? 0) === 0) {
                await client.query('ROLLBACK');
                transactionFinished = true;

                throw new BadRequestException(
                    'Invalid or expired reset session.',
                );
            }

            const grant = grantResult.rows[0];

            if (
                grant.used_at !== null ||
                !grant.is_valid_time ||
                grant.status !== 'active' ||
                grant.email_verified_at === null ||
                grant.deleted_at !== null
            ) {
                await client.query('ROLLBACK');
                transactionFinished = true;

                throw new BadRequestException(
                    'Invalid or expired reset session.',
                );
            }

            // Update the password.
            const credentialResult = await client.query(
                `
                UPDATE public.auth_credentials
                SET
                    password_hash = $2,
                    password_changed_at = now(),
                    failed_attempts = 0,
                    locked_until = NULL
                WHERE user_id = $1
                RETURNING user_id
                `,
                [grant.user_id, newPasswordHash],
            );

            if ((credentialResult.rowCount ?? 0) !== 1) {
                throw new InternalServerErrorException(
                    'Unable to update account credentials.',
                );
            }

            // Consume the reset grant.
            await client.query(
                `
                UPDATE public.auth_password_resets
                SET used_at = now()
                WHERE id = $1
                `,
                [grant.reset_id],
            );

            // Revoke every existing session.
            await client.query(
                `
                UPDATE public.auth_sessions
                SET
                    revoked_at = now(),
                    revoked_reason = 'password_reset'
                WHERE user_id = $1
                  AND revoked_at IS NULL
                `,
                [grant.user_id],
            );

            // Record the security event.
            await client.query(
                `
                INSERT INTO public.auth_security_events (
                    user_id,
                    event_type,
                    severity,
                    metadata
                )
                VALUES (
                    $1,
                    'password_reset_completed',
                    'info',
                    '{}'::jsonb
                )
                `,
                [grant.user_id],
            );

            await client.query('COMMIT');
            transactionFinished = true;

            return {
                ok: true,
                message:
                    'Your password has been reset successfully. Please log in again.',
            };

        } catch (error) {
            if (!transactionFinished) {
                await client.query('ROLLBACK');
            }

            throw error;

        } finally {
            client.release();
        }
    }
}