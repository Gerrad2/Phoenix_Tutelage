import {
    Injectable,
    BadRequestException,
    InternalServerErrorException,
} from '@nestjs/common';

import { PoolClient } from 'pg';
import { pool } from '../../../db';

import { VerifyEmailDto } from '../dto/verify-email.dto';

import { VerificationTokenCheckerService } from './verification-token-checker.service';
import { EmailVerificationCompleterService } from './email-verification-completer.service';

@Injectable()
export class EmailVerificationService {

    constructor(
        private readonly tokenChecker: VerificationTokenCheckerService,
        private readonly verificationCompleter: EmailVerificationCompleterService,
    ) { }

    async verify(dto: VerifyEmailDto) {

        // Validate the submitted token.
        if (
            !dto ||
            typeof dto.token !== 'string' ||
            dto.token.length !== 43
        ) {
            throw new BadRequestException(
                'Invalid or expired verification link.',
            );
        }

        const client: PoolClient = await pool.connect();

        try {
            // Begin the database transaction.
            await client.query('BEGIN');

            // Find and lock the verification token.
            const verificationToken =
                await this.tokenChecker.findValidToken(
                    client,
                    dto.token,
                );

            if (!verificationToken) {
                throw new BadRequestException(
                    'This verification link is invalid, expired or already used.',
                );
            }

            // Complete verification and activate the account.
            await this.verificationCompleter.complete(
                client,
                verificationToken.user_id,
                verificationToken.id,
            );

            // Save the changes.
            await client.query('COMMIT');

            return {
                success: true,
                message: 'Your email has been verified successfully. You can now log in.',
            };

        } catch (error) {

            await client.query('ROLLBACK').catch(() => undefined);

            if (error instanceof BadRequestException) {
                throw error;
            }

            throw new InternalServerErrorException(
                'We could not verify your email. Please try again.',
            );

        } finally {
            client.release();
        }
    }
}