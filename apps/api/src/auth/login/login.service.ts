import {
    Injectable,
    UnauthorizedException,
    ForbiddenException,
    InternalServerErrorException,
} from '@nestjs/common';

import { PoolClient } from 'pg';
import * as argon2 from 'argon2';

import { pool } from '../../db';
import { EmailNormalizerService } from '../signup/services/email-normalizer.service';
import { AccountCheckerService } from '../signup/services/account-checker.service';
import { SessionCreatorService } from '../sessions/services/session-creator.service';
import { AccessTokenService } from '../sessions/services/access-token.service';

export interface LoginDto {
    email: string;
    password: string;
    rememberMe?: boolean;
}

@Injectable()
export class LoginService {
    private readonly maxFailedAttempts = 5;
    private readonly lockDurationMinutes = 15;

    constructor(
        private readonly emailNormalizer: EmailNormalizerService,
        private readonly accountChecker: AccountCheckerService,
        private readonly sessionCreator: SessionCreatorService,
        private readonly accessTokenService: AccessTokenService,
    ) { }

    async login(dto: LoginDto): Promise<{
        success: true;
        userId: string;
        accessToken: string;
        refreshToken: string;
        sessionId: string;
        expiresAt: Date;
    }> {
        if (
            !dto ||
            typeof dto.email !== 'string' ||
            typeof dto.password !== 'string' ||
            !dto.email.trim() ||
            !dto.password
        ) {
            throw new UnauthorizedException('Invalid email or password.');
        }

        const email = this.emailNormalizer.normalize(dto.email);
        const client: PoolClient = await pool.connect();

        let transactionOpen = false;
        let authenticationError: UnauthorizedException | null = null;

        try {
            await client.query('BEGIN');
            transactionOpen = true;

            const account = await this.accountChecker.findByEmail(
                client,
                email,
            );

            if (!account) {
                authenticationError = new UnauthorizedException(
                    'Invalid email or password.',
                );
            } else if (
                account.status === 'suspended' ||
                account.status === 'locked' ||
                account.status === 'deleted' ||
                account.deleted_at !== null
            ) {
                throw new ForbiddenException(
                    'This account is currently unavailable.',
                );
            } else if (
                account.status !== 'active' ||
                account.email_verified_at === null
            ) {
                throw new ForbiddenException(
                    'Please verify your email before logging in.',
                );
            } else {
                const credentialResult = await client.query<{
                    password_hash: string;
                    algorithm: string;
                    failed_attempts: number;
                    locked_until: Date | null;
                }>(
                    `
                    SELECT
                        password_hash,
                        algorithm,
                        failed_attempts,
                        locked_until
                    FROM public.auth_credentials
                    WHERE user_id = $1
                    FOR UPDATE
                    `,
                    [account.id],
                );

                const credential = credentialResult.rows[0];

                if (
                    !credential ||
                    credential.algorithm !== 'argon2id'
                ) {
                    throw new UnauthorizedException(
                        'Invalid email or password.',
                    );
                }

                // Check whether the temporary lockout is still active.
                if (
                    credential.locked_until &&
                    new Date(credential.locked_until).getTime() > Date.now()
                ) {
                    authenticationError = new UnauthorizedException(
                        'Invalid email or password.',
                    );
                } else {
                    // Clear an expired lockout before checking the password.
                    if (credential.locked_until) {
                        await client.query(
                            `
                            UPDATE public.auth_credentials
                            SET
                                failed_attempts = 0,
                                locked_until = NULL,
                                updated_at = NOW()
                            WHERE user_id = $1
                            `,
                            [account.id],
                        );

                        credential.failed_attempts = 0;
                    }

                    const passwordIsValid = await argon2.verify(
                        credential.password_hash,
                        dto.password,
                    );

                    if (!passwordIsValid) {
                        const nextAttempts =
                            credential.failed_attempts + 1;

                        if (
                            nextAttempts >= this.maxFailedAttempts
                        ) {
                            await client.query(
                                `
                                UPDATE public.auth_credentials
                                SET
                                    failed_attempts = $2,
                                    locked_until = NOW() + INTERVAL '15 minutes',
                                    updated_at = NOW()
                                WHERE user_id = $1
                                `,
                                [account.id, nextAttempts],
                            );
                        } else {
                            await client.query(
                                `
                                UPDATE public.auth_credentials
                                SET
                                    failed_attempts = $2,
                                    updated_at = NOW()
                                WHERE user_id = $1
                                `,
                                [account.id, nextAttempts],
                            );
                        }

                        authenticationError = new UnauthorizedException(
                            'Invalid email or password.',
                        );
                    } else {
                        // Successful login: reset failed attempts.
                        await client.query(
                            `
                            UPDATE public.auth_credentials
                            SET
                                failed_attempts = 0,
                                locked_until = NULL,
                                updated_at = NOW()
                            WHERE user_id = $1
                            `,
                            [account.id],
                        );

                        const session =
                            await this.sessionCreator.createSession(
                                client,
                                account.id,
                            );

                        const accessToken =
                            await this.accessTokenService.createAccessToken(
                                account.id,
                            );

                        await client.query('COMMIT');
                        transactionOpen = false;

                        return {
                            success: true,
                            userId: account.id,
                            accessToken,
                            refreshToken: session.refreshToken,
                            sessionId: session.sessionId,
                            expiresAt: session.expiresAt,
                        };
                    }
                }
            }

            // Commit failed-attempt updates before rejecting the login.
            await client.query('COMMIT');
            transactionOpen = false;

            if (authenticationError) {
                throw authenticationError;
            }

            // This must be outside the if statement.
            throw new UnauthorizedException('Invalid email or password.');
        } catch (error) {
            if (transactionOpen) {
                await client.query('ROLLBACK').catch(() => undefined);
            }

            if (
                error instanceof UnauthorizedException ||
                error instanceof ForbiddenException ||
                error instanceof InternalServerErrorException
            ) {
                throw error;
            }

            throw new InternalServerErrorException(
                'Unable to complete login. Please try again.',
            );
        } finally {
            client.release();
        }
    }
}