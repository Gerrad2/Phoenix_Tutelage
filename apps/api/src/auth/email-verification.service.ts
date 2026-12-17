/**
 * Email verification service
 *
 * Confirms a user's email address using the token sent during signup.
 * Only the hashed token is stored in the database.
 */

import { Injectable, BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import { pool } from '../db';

@Injectable()
export class EmailVerificationService {
    async verifyEmail(rawToken: string): Promise<{
        ok: boolean;
        message: string;
    }> {
        // Validate the token format.
        if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
            throw new BadRequestException('Invalid or expired verification link.');
        }

        // Hash the token before looking it up.
        const tokenHash = createHash('sha256')
            .update(rawToken)
            .digest('hex');

        const client = await pool.connect();

        try {
            await client.query('begin');

            // Find an unused, unexpired signup token and lock its records.
            const result = await client.query<{
                id: string;
                user_id: string;
                status: string;
            }>(
                `select
                    v.id,
                    v.user_id,
                    u.status
                 from public.auth_email_verifications v
                 join public.auth_users u
                    on u.id = v.user_id
                    and u.email = v.target_email
                 where v.token_hash = $1
                    and v.purpose = 'signup'
                    and v.used_at is null
                    and v.expires_at > now()
                 for update of v, u`,
                [tokenHash],
            );

            if (result.rowCount !== 1) {
                throw new BadRequestException(
                    'Invalid or expired verification link.',
                );
            }

            const verification = result.rows[0]!;

            // Only pending accounts can be activated.
            if (verification.status !== 'pending_verification') {
                throw new BadRequestException(
                    'This account cannot be verified.',
                );
            }

            // Mark the verification token as used.
            const used = await client.query(
                `update public.auth_email_verifications
                 set used_at = now()
                 where id = $1
                    and used_at is null`,
                [verification.id],
            );

            if (used.rowCount !== 1) {
                throw new BadRequestException(
                    'Invalid or expired verification link.',
                );
            }

            // Activate the account and record email verification.
            const activated = await client.query(
                `update public.auth_users
                 set
                    email_verified_at = now(),
                    status = 'active',
                    updated_at = now()
                 where id = $1
                    and status = 'pending_verification'
                    and email_verified_at is null`,
                [verification.user_id],
            );

            if (activated.rowCount !== 1) {
                throw new BadRequestException(
                    'This account cannot be verified.',
                );
            }

            await client.query('commit');

            return {
                ok: true,
                message: 'Your email has been verified successfully.',
            };

        } catch (error: unknown) {
            await client.query('rollback');
            throw error;

        } finally {
            client.release();
        }
    }
}