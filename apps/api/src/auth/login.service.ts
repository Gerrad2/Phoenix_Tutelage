import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { SignJWT } from 'jose';
import { pool } from '../db';
import { verifyPassword } from './password';

const SESSION_DURATION = {
    normal: 24 * 60 * 60,
    remember: 30 * 24 * 60 * 60,
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_ISSUER = process.env.JWT_ISSUER;
const JWT_AUDIENCE = process.env.JWT_AUDIENCE;

if (!JWT_SECRET || !JWT_ISSUER || !JWT_AUDIENCE) {
    throw new Error(
        'JWT_SECRET, JWT_ISSUER and JWT_AUDIENCE must be configured.',
    );
}

const jwtKey = new TextEncoder().encode(JWT_SECRET);

interface LoginMetadata {
    ipAddress?: string;
    userAgent?: string;
}

@Injectable()
export class LoginService {
    async login(
        email: string,
        password: string,
        rememberMe: boolean,
        metadata: LoginMetadata = {},
    ) {
        const cleanEmail = email.trim().toLowerCase();

        const client = await pool.connect();

        try {
            await client.query('BEGIN');

            const result = await client.query<{
                id: string;
                email: string;
                status: string;
                email_verified_at: Date | null;
                password_hash: string;
                failed_attempts: number;
                locked_until: Date | null;
            }>(
                `SELECT
                    u.id,
                    u.email,
                    u.status,
                    u.email_verified_at,
                    c.password_hash,
                    c.failed_attempts,
                    c.locked_until
                 FROM public.auth_users u
                 INNER JOIN public.auth_credentials c
                    ON c.user_id = u.id
                 WHERE u.email = $1
                 FOR UPDATE OF u, c`,
                [cleanEmail],
            );

            const user = result.rows[0];

            // Do not reveal whether an email has an account.
            if (!user) {
                await this.recordAttempt(
                    client,
                    cleanEmail,
                    null,
                    'unknown_email',
                    metadata,
                );

                await client.query('COMMIT');

                throw new Error('Invalid email or password.');
            }

            // Check temporary lock.
            if (
                user.locked_until &&
                new Date(user.locked_until).getTime() > Date.now()
            ) {
                await this.recordAttempt(
                    client,
                    cleanEmail,
                    user.id,
                    'locked',
                    metadata,
                );

                await client.query('COMMIT');

                throw new Error(
                    'Too many unsuccessful attempts. Please try again later.',
                );
            }

            // Verify the supplied password against the Argon2id hash.
            const passwordIsValid = await verifyPassword(
                user.password_hash,
                password,
            );

            if (!passwordIsValid) {
                const nextAttempts = user.failed_attempts + 1;

                if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
                    await client.query(
                        `UPDATE public.auth_credentials
                         SET failed_attempts = 0,
                             locked_until = now() +
                                ($2 * interval '1 minute')
                         WHERE user_id = $1`,
                        [user.id, LOCK_DURATION_MINUTES],
                    );
                } else {
                    await client.query(
                        `UPDATE public.auth_credentials
                         SET failed_attempts = $2,
                             locked_until = NULL
                         WHERE user_id = $1`,
                        [user.id, nextAttempts],
                    );
                }

                await this.recordAttempt(
                    client,
                    cleanEmail,
                    user.id,
                    'wrong_password',
                    metadata,
                );

                await client.query('COMMIT');

                if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
                    throw new Error(
                        'Too many unsuccessful attempts. Please try again in 15 minutes.',
                    );
                }

                throw new Error('Invalid email or password.');
            }

            // Check account status after confirming the password.
            if (
                user.status === 'pending_verification' ||
                !user.email_verified_at
            ) {
                await client.query('COMMIT');

                throw new Error(
                    'Please verify your email before signing in.',
                );
            }

            if (user.status !== 'active') {
                await client.query('COMMIT');

                throw new Error(
                    'Your account is not available for login.',
                );
            }

            // Successful login: reset failed attempts.
            await client.query(
                `UPDATE public.auth_credentials
                 SET failed_attempts = 0,
                     locked_until = NULL
                 WHERE user_id = $1`,
                [user.id],
            );

            const sessionId = randomUUID();

            const duration = rememberMe
                ? SESSION_DURATION.remember
                : SESSION_DURATION.normal;

            const expiresAt = new Date(
                Date.now() + duration * 1000,
            );

            // Store a hash of the IP address, never the raw address.
            const ipHash = metadata.ipAddress
                ? createHash('sha256')
                    .update(metadata.ipAddress)
                    .digest('hex')
                : null;

            // Create the database session.
            await client.query(
                `INSERT INTO public.auth_sessions (
                    id,
                    user_id,
                    ip_hash,
                    user_agent,
                    expires_at
                )
                VALUES ($1, $2, $3, $4, $5)`,
                [
                    sessionId,
                    user.id,
                    ipHash,
                    metadata.userAgent ?? null,
                    expiresAt,
                ],
            );

            // Update the user's last login time.
            await client.query(
                `UPDATE public.auth_users
                 SET last_login_at = now()
                 WHERE id = $1`,
                [user.id],
            );

            // Record the successful login.
            await this.recordAttempt(
                client,
                cleanEmail,
                user.id,
                'success',
                metadata,
            );

            await client.query('COMMIT');

            // Sign the session token.
            const token = await new SignJWT({
                sid: sessionId,
            })
                .setProtectedHeader({ alg: 'HS256' })
                .setSubject(user.id)
                .setIssuer(JWT_ISSUER!)
                .setAudience(JWT_AUDIENCE!)
                .setIssuedAt()
                .setExpirationTime(`${duration}s`)
                .sign(jwtKey);

            return {
                ok: true,
                token,
                expiresAt: expiresAt.toISOString(),
                rememberMe,
            };

        } catch (error) {
            await client.query('ROLLBACK').catch(() => undefined);
            throw error;

        } finally {
            client.release();
        }
    }

    private async recordAttempt(
        client: import('pg').PoolClient,
        email: string,
        userId: string | null,
        outcome:
            | 'success'
            | 'wrong_password'
            | 'unknown_email'
            | 'locked',
        metadata: LoginMetadata,
    ) {
        const ipHash = metadata.ipAddress
            ? createHash('sha256')
                .update(metadata.ipAddress)
                .digest('hex')
            : null;

        await client.query(
            `INSERT INTO public.auth_login_attempts (
                user_id,
                email_attempted,
                ip_hash,
                outcome,
                user_agent
            )
            VALUES ($1, $2, $3, $4, $5)`,
            [
                userId,
                email,
                ipHash,
                outcome,
                metadata.userAgent ?? null,
            ],
        );
    }
}