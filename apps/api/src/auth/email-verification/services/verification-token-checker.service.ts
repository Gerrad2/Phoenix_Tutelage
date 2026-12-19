import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PoolClient } from 'pg';

/**
 * Information returned when a valid verification token is found.
 */
export interface ValidVerificationToken {
    id: string;
    user_id: string;
    target_email: string;
    expires_at: Date;
}

@Injectable()
export class VerificationTokenCheckerService {

    async findValidToken(
        client: PoolClient,
        token: string,
    ): Promise<ValidVerificationToken | null> {

        // Hash the submitted token to match the hash stored in the database.
        const tokenHash = createHash('sha256')
            .update(token)
            .digest('hex');

        // Find an unused, unexpired signup verification token.
        const result = await client.query<ValidVerificationToken>(
            `
            SELECT
    v.id,
    v.user_id,
    v.target_email,
    v.expires_at
FROM public.auth_email_verifications v
INNER JOIN public.auth_users u
    ON u.id = v.user_id
WHERE v.token_hash = $1
  AND v.purpose = 'signup'
  AND v.used_at IS NULL
  AND v.expires_at > NOW()
  AND u.email = v.target_email
  AND u.status = 'pending_verification'
  AND u.email_verified_at IS NULL
FOR UPDATE OF v, u
            `,
            [tokenHash],
        );

        // Return null when the token is invalid, expired or already used.
        return result.rows[0] ?? null;
    }
}