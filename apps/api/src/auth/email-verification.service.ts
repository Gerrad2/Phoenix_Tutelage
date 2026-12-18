/**
 * Email verification service
 *
 * Confirms a user's email address and allows pending users
 * to request a fresh verification link.
 */

import {
    Injectable,
    BadRequestException,
    Logger,
} from '@nestjs/common';

import { createHash, randomBytes } from 'crypto';
import { pool } from '../db';
import { sendSignupEmail } from './mailer';

@Injectable()
export class EmailVerificationService {
    private readonly logger = new Logger(EmailVerificationService.name);

    private readonly resendCooldownSeconds = 60;

    /**
     * Resend signup verification email.
     */
    async resendVerificationEmail(email: string): Promise<{
        ok: boolean;
        message: string;
    }> {
        const reply = {
            ok: true,
            message: 'If your account is awaiting verification, a new confirmation link will be sent.',
        };

        const client = await pool.connect();

        try {
            await client.query('begin');

            // Lock the account to prevent simultaneous resend requests.
            const userResult = await client.query<{
                id: string;
                email: string;
            }>(
                `select id, email
                 from public.auth_users
                 where email = $1
                    and status = 'pending_verification'
                    and email_verified_at is null
                    and deleted_at is null
                 for update`,
                [email],
            );

            if (userResult.rowCount !== 1) {
                await client.query('commit');
                return reply;
            }

            if (userResult.rowCount !== 1) {
                this.logger.warn(
                    'Resend stopped: no pending verification account was found.',
                );

                await client.query('commit');
                return reply;
            }

            this.logger.log('Pending account found. Checking resend cooldown.');

            const user = userResult.rows[0]!;

            // Check when the last verification email was requested.
            const previous = await client.query<{
                elapsed_seconds: string | null;
            }>(
                `select
                    extract(
                        epoch from (now() - max(created_at))
                    ) as elapsed_seconds
                 from public.auth_email_verifications
                 where user_id = $1
                    and purpose = 'signup'`,
                [user.id],
            );

            const elapsedSeconds = Number(
                previous.rows[0]?.elapsed_seconds ?? 0,
            );

            if (elapsedSeconds < this.resendCooldownSeconds) {
                this.logger.warn(
                    `Resend stopped: cooldown active. ${Math.ceil(
                        this.resendCooldownSeconds - elapsedSeconds,
                    )} seconds remaining.`,
                );

                await client.query('commit');
                return reply;
            }

            this.logger.log('Cooldown passed. Generating a new verification token.');
            // Generate a fresh verification token.
            const rawToken = randomBytes(32).toString('base64url');

            const tokenHash = createHash('sha256')
                .update(rawToken)
                .digest('hex');

            // Invalidate previous unused verification links.
            await client.query(
                `update public.auth_email_verifications
                 set used_at = now()
                 where user_id = $1
                    and purpose = 'signup'
                    and used_at is null`,
                [user.id],
            );

            // Save the new verification token.
            await client.query(
                `insert into public.auth_email_verifications
                    (user_id, token_hash, purpose, target_email, expires_at)
                 values ($1, $2, 'signup', $3, now() + interval '5 minutes')`,
                [user.id, tokenHash, user.email],
            );

            this.logger.log('New verification token saved successfully.');

            await client.query('commit');

            // Send the new verification email in the background.
            void sendSignupEmail(user.email, rawToken).catch((err) =>
                this.logger.error(
                    'Could not resend confirmation email',
                    err,
                ),
            );

            return reply;

        } catch (error: unknown) {
            await client.query('rollback');
            throw error;

        } finally {
            client.release();
        }
    }

    /**
     * Verify signup email using its token.
     */
    async verifyEmail(rawToken: string): Promise<{
        ok: boolean;
        message: string;
    }> {
        if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
            throw new BadRequestException(
                'Invalid or expired verification link.',
            );
        }

        const tokenHash = createHash('sha256')
            .update(rawToken)
            .digest('hex');

        const client = await pool.connect();

        try {
            await client.query('begin');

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

            if (verification.status !== 'pending_verification') {
                throw new BadRequestException(
                    'This account cannot be verified.',
                );
            }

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