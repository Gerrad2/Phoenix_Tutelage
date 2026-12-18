import {
    BadRequestException,
    Injectable,
    Logger,
    HttpException,
    HttpStatus,
    InternalServerErrorException,
} from '@nestjs/common';

import { randomInt, createHmac, timingSafeEqual } from 'crypto';
import { PoolClient } from 'pg';
import { pool } from '../db';

export type OtpPurpose =
    | 'phone_verify'
    | 'login_mfa'
    | 'password_reset'
    | 'password_change'
    | 'email_verify'
    | 'email_change'
    | 'mfa_setup'
    | 'mfa_disable';

@Injectable()
export class OtpService {
    private readonly logger = new Logger(OtpService.name);

    private readonly otpLifetimeSeconds = 60;
    private readonly maxAttempts = 3;
    private readonly resendCooldownSeconds = 60;

    private get pepper(): string {
        const value = process.env.OTP_PEPPER;

        if (!value || value.length < 32) {
            throw new InternalServerErrorException(
                'OTP_PEPPER must be configured with a sufficiently long secret.',
            );
        }

        return value;
    }

    /**
     * Generate a cryptographically secure six-digit OTP.
     */
    private generateCode(): string {
        return randomInt(100000, 1000000).toString();
    }

    /**
     * Create a keyed hash.
     * The actual OTP is never stored in the database.
     */
    private hashCode(
        userId: string,
        purpose: OtpPurpose,
        channel: 'email',
        code: string,
    ): string {
        return createHmac('sha256', this.pepper)
            .update(`${userId}:${purpose}:${channel}:${code}`)
            .digest('hex');
    }

    /**
     * Hash request IP addresses before storing them.
     */
    private hashIp(ip?: string): string | null {
        if (!ip) return null;

        return createHmac('sha256', this.pepper)
            .update(`ip:${ip}`)
            .digest('hex');
    }

    /**
     * Issue a new email OTP.
     *
     * The previous unused OTP is invalidated.
     * Database time controls the 60-second expiry.
     */
    async issueEmailOtp(
        userId: string,
        purpose: OtpPurpose,
        requestIp?: string,
    ): Promise<{ expiresAt: Date }> {

        // Phone verification will be implemented with SMS later.
        if (purpose === 'phone_verify') {
            throw new BadRequestException(
                'Phone OTP delivery is not available yet.',
            );
        }

        if (process.env.NODE_ENV === 'production') {
            throw new InternalServerErrorException(
                'Email OTP delivery has not been configured.',
            );
        }

        const code = this.generateCode();
        const codeHash = this.hashCode(
            userId,
            purpose,
            'email',
            code,
        );

        const ipHash = this.hashIp(requestIp);

        const client = await pool.connect();

        try {
            await client.query('BEGIN');

            // Lock the account to prevent simultaneous OTP issuance.
            const userResult = await client.query(
                `
                SELECT
                    id,
                    email,
                    email_verified_at,
                    status,
                    deleted_at
                FROM public.auth_users
                WHERE id = $1
                FOR UPDATE
                `,
                [userId],
            );

            if (userResult.rowCount === 0) {
                throw new BadRequestException(
                    'Unable to issue an OTP for this account.',
                );
            }

            const user = userResult.rows[0];

            if (
                user.status !== 'active' ||
                user.deleted_at !== null ||
                !user.email_verified_at
            ) {
                throw new BadRequestException(
                    'A verified active email address is required.',
                );
            }

            // Check when the previous OTP was issued.
            const previousResult = await client.query(
                `
    SELECT
        last_sent_at,
        EXTRACT(
            EPOCH FROM (now() - last_sent_at)
        ) AS elapsed_seconds
    FROM public.auth_otp_codes
    WHERE user_id = $1
      AND purpose = $2
    ORDER BY created_at DESC
    LIMIT 1
    `,
                [userId, purpose],
            );

            if ((previousResult.rowCount ?? 0) > 0) {
                const elapsedSeconds = Number(
                    previousResult.rows[0].elapsed_seconds,
                );

                if (elapsedSeconds < this.resendCooldownSeconds) {
                    throw new HttpException(
                        'Please wait before requesting another OTP.',
                        HttpStatus.TOO_MANY_REQUESTS,
                    );
                }
            }

            // Invalidate the previous unused OTP.
            await client.query(
                `
                UPDATE public.auth_otp_codes
                SET used_at = now()
                WHERE user_id = $1
                  AND purpose = $2
                  AND used_at IS NULL
                `,
                [userId, purpose],
            );

            // Create the new OTP.
            const insertResult = await client.query(
                `
                INSERT INTO public.auth_otp_codes (
                    user_id,
                    purpose,
                    channel,
                    code_hash,
                    expires_at,
                    attempts,
                    max_attempts,
                    request_ip_hash,
                    last_sent_at
                )
                VALUES (
                    $1,
                    $2,
                    'email',
                    $3,
                    now() + interval '60 seconds',
                    0,
                    $4,
                    $5,
                    now()
                )
                RETURNING expires_at
                `,
                [
                    userId,
                    purpose,
                    codeHash,
                    this.maxAttempts,
                    ipHash,
                ],
            );

            await client.query('COMMIT');

            // Development only. No real email is sent yet.
            if (process.env.NODE_ENV === 'production') {
                throw new InternalServerErrorException(
                    'Email OTP delivery has not been configured.',
                );
            }

            this.logger.log(
                `[DEV ONLY] OTP for ${user.email} (${purpose}): ${code}`,
            );

            return {
                expiresAt: insertResult.rows[0].expires_at,
            };

        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Verify and consume an OTP inside an existing transaction.
     *
     * The calling service must begin and commit/rollback the transaction.
     * This allows password changes and OTP consumption to succeed or fail
     * together.
     */
    async verifyOtpInTransaction(
        client: PoolClient,
        userId: string,
        purpose: OtpPurpose,
        code: string,
    ): Promise<boolean> {

        if (!/^\d{6}$/.test(code)) {
            return false;
        }

        const result = await client.query(
            `
            SELECT
                id,
                code_hash,
                attempts,
                max_attempts,
                expires_at > now() AS is_valid_time
            FROM public.auth_otp_codes
            WHERE user_id = $1
              AND purpose = $2
              AND channel = 'email'
              AND used_at IS NULL
            ORDER BY created_at DESC
            LIMIT 1
            FOR UPDATE
            `,
            [userId, purpose],
        );

        if (result.rowCount === 0) {
            return false;
        }

        const otp = result.rows[0];

        // Expired OTPs cannot be used.
        if (!otp.is_valid_time) {
            await client.query(
                `
                UPDATE public.auth_otp_codes
                SET used_at = now()
                WHERE id = $1
                `,
                [otp.id],
            );

            return false;
        }

        // Enforce the maximum number of attempts.
        if (otp.attempts >= otp.max_attempts) {
            await client.query(
                `
                UPDATE public.auth_otp_codes
                SET used_at = now()
                WHERE id = $1
                `,
                [otp.id],
            );

            return false;
        }

        const submittedHash = Buffer.from(
            this.hashCode(userId, purpose, 'email', code),
            'hex',
        );

        const storedHash = Buffer.from(
            otp.code_hash,
            'hex',
        );

        const matches =
            submittedHash.length === storedHash.length &&
            timingSafeEqual(submittedHash, storedHash);

        if (!matches) {
            // Consume the OTP after the third incorrect attempt.
            await client.query(
                `
                UPDATE public.auth_otp_codes
                SET
                    attempts = attempts + 1,
                    used_at = CASE
                        WHEN attempts + 1 >= max_attempts
                        THEN now()
                        ELSE used_at
                    END
                WHERE id = $1
                `,
                [otp.id],
            );

            return false;
        }

        // Successful OTPs are single-use.
        await client.query(
            `
            UPDATE public.auth_otp_codes
            SET used_at = now()
            WHERE id = $1
            `,
            [otp.id],
        );

        return true;
    }
}