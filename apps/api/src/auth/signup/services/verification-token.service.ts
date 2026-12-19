import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PoolClient } from 'pg';

export interface GeneratedVerificationToken {
    token: string;
    expiresAt: Date;
}

@Injectable()
export class VerificationTokenService {
    async generate(
        client: PoolClient,
        userId: string,
        email: string,
    ): Promise<GeneratedVerificationToken> {

        // Generate a cryptographically secure random token.
        const token = randomBytes(32).toString('base64url');

        // Store only the SHA-256 hash, never the original token.
        const tokenHash = createHash('sha256')
            .update(token)
            .digest('hex');

        // Invalidate any previously unused signup verification token.
        await client.query(
            `
            UPDATE public.auth_email_verifications
            SET used_at = NOW()
            WHERE user_id = $1
              AND purpose = 'signup'
              AND used_at IS NULL
            `,
            [userId],
        );

        // Store the new verification token.
        // The database allows a maximum expiry window of five minutes.
        const result = await client.query<{ expires_at: Date }>(
            `
            INSERT INTO public.auth_email_verifications (
                user_id,
                token_hash,
                purpose,
                target_email,
                expires_at,
                last_sent_at
            )
            VALUES (
                $1,
                $2,
                'signup',
                $3,
                NOW() + INTERVAL '5 minutes',
                NOW()
            )
            RETURNING expires_at
            `,
            [userId, tokenHash, email],
        );

        if (!result.rows[0]) {
            throw new Error('Verification token creation failed.');
        }

        return {
            token,
            expiresAt: result.rows[0].expires_at,
        };
    }
}