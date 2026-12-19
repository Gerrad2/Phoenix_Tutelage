import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';

import { RefreshTokenService } from './refresh-token.service';

export interface SessionMetadata {
    deviceName?: string;
    deviceId?: string;
    ipHash?: string;
    userAgent?: string;
}

export interface CreatedSession {
    sessionId: string;
    refreshToken: string;
    expiresAt: Date;
}

@Injectable()
export class SessionCreatorService {
    private readonly sessionDurationDays = 30;

    constructor(
        private readonly refreshTokenService: RefreshTokenService,
    ) { }

    async createSession(
        client: PoolClient,
        userId: string,
        metadata: SessionMetadata = {},
    ): Promise<CreatedSession> {
        if (!userId) {
            throw new InternalServerErrorException(
                'A user ID is required to create a session.',
            );
        }

        const refreshToken =
            this.refreshTokenService.generateRefreshToken();

        const refreshTokenHash =
            this.refreshTokenService.hashRefreshToken(refreshToken);

        const familyId = randomUUID();

        const expiresAt = new Date(
            Date.now() + this.sessionDurationDays * 24 * 60 * 60 * 1000,
        );

        try {
            // Create the session.
            const sessionResult = await client.query(
                `
                INSERT INTO public.auth_sessions (
                    user_id,
                    device_name,
                    device_id,
                    ip_hash,
                    user_agent,
                    expires_at
                )
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id
                `,
                [
                    userId,
                    metadata.deviceName ?? null,
                    metadata.deviceId ?? null,
                    metadata.ipHash ?? null,
                    metadata.userAgent ?? null,
                    expiresAt,
                ],
            );

            const sessionId = sessionResult.rows[0]?.id;

            if (!sessionId) {
                throw new Error('Session creation failed.');
            }

            // Store only the hashed refresh token.
            await client.query(
                `
                INSERT INTO public.auth_refresh_tokens (
                    session_id,
                    user_id,
                    token_hash,
                    family_id,
                    expires_at,
                    ip_hash
                )
                VALUES ($1, $2, $3, $4, $5, $6)
                `,
                [
                    sessionId,
                    userId,
                    refreshTokenHash,
                    familyId,
                    expiresAt,
                    metadata.ipHash ?? null,
                ],
            );

            return {
                sessionId,
                refreshToken,
                expiresAt,
            };
        } catch {
            throw new InternalServerErrorException(
                'Unable to create an authenticated session.',
            );
        }
    }
}