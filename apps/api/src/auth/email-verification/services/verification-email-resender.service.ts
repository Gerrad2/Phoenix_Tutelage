import {
    Injectable,
    BadRequestException,
    InternalServerErrorException,
} from '@nestjs/common';

import { PoolClient } from 'pg';
import { pool } from '../../../db';

import { ResendVerificationDto } from '../dto/resend-verification.dto';

import { EmailNormalizerService } from '../../signup/services/email-normalizer.service';
import { AccountCheckerService } from '../../signup/services/account-checker.service';
import { VerificationTokenService } from '../../signup/services/verification-token.service';
import { SignupEmailService } from '../../signup/services/signup-email.service';

@Injectable()
export class VerificationEmailResenderService {

    constructor(
        private readonly emailNormalizer: EmailNormalizerService,
        private readonly accountChecker: AccountCheckerService,
        private readonly tokenService: VerificationTokenService,
        private readonly emailService: SignupEmailService,
    ) { }

    async resend(dto: ResendVerificationDto) {

        // Validate the supplied email address.
        if (
            !dto ||
            typeof dto.email !== 'string' ||
            !dto.email.trim()
        ) {
            throw new BadRequestException('A valid email address is required.');
        }

        const email = this.emailNormalizer.normalize(dto.email);

        const client: PoolClient = await pool.connect();

        let token = '';

        try {
            await client.query('BEGIN');

            // Find and lock the account.
            const account = await this.accountChecker.findByEmail(
                client,
                email,
            );

            // Do not reveal whether an email address has an account.
            if (!account) {
                await client.query('COMMIT');

                return {
                    success: true,
                    message: 'If an account requires verification, a new email will be sent.',
                };
            }

            // Only pending accounts can receive signup verification links.
            if (
                account.status !== 'pending_verification' ||
                account.email_verified_at !== null ||
                account.deleted_at !== null
            ) {
                await client.query('COMMIT');

                return {
                    success: true,
                    message: 'If an account requires verification, a new email will be sent.',
                };
            }

            // Check when the last signup verification email was sent.
            const recentVerification = await client.query(
                `
    SELECT
        last_sent_at,
        last_sent_at > NOW() - INTERVAL '60 seconds' AS cooldown_active
    FROM public.auth_email_verifications
    WHERE user_id = $1
      AND purpose = 'signup'
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE
    `,
                [account.id],
            );

            // Prevent repeated verification email requests within 60 seconds.
            if (recentVerification.rows[0]?.cooldown_active) {
                await client.query('COMMIT');

                return {
                    success: true,
                    message: 'If an account requires verification, a new email will be sent.',
                };
            }

            // Generate a fresh verification token.
            const generatedToken = await this.tokenService.generate(
                client,
                account.id,
                email,
            );

            token = generatedToken.token;

            await client.query('COMMIT');

        } catch (error) {
            await client.query('ROLLBACK').catch(() => undefined);
            throw error;

        } finally {
            client.release();
        }

        // Send the email after the database transaction commits.
        try {
            await this.emailService.sendVerificationEmail(email, token);
        } catch {
            throw new InternalServerErrorException(
                'We could not send your verification email. Please try again later.',
            );
        }

        return {
            success: true,
            message: 'If an account requires verification, a new email will be sent.',
        };
    }
}