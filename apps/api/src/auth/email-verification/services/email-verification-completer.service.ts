import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

@Injectable()
export class EmailVerificationCompleterService {

    /**
     * Completes email verification by:
     * 1. Marking the verification token as used.
     * 2. Activating the user's account.
     *
     * Both operations must run inside the same database transaction.
     */
    async complete(
        client: PoolClient,
        userId: string,
        tokenId: string,
    ): Promise<void> {

        // Mark the verification token as used.
        const tokenResult = await client.query(
            `
            UPDATE public.auth_email_verifications
            SET used_at = NOW()
            WHERE id = $1
              AND user_id = $2
              AND purpose = 'signup'
              AND used_at IS NULL
              AND expires_at > NOW()
            `,
            [tokenId, userId],
        );

        // Ensure the token was successfully consumed.
        if (tokenResult.rowCount !== 1) {
            throw new Error(
                'Verification token could not be completed.',
            );
        }

        // Verify the user's email and activate their account.
        const accountResult = await client.query(
            `
            UPDATE public.auth_users
            SET
                email_verified_at = NOW(),
                status = 'active',
                updated_at = NOW()
            WHERE id = $1
              AND status = 'pending_verification'
              AND email_verified_at IS NULL
            `,
            [userId],
        );

        // Ensure the account was successfully activated.
        if (accountResult.rowCount !== 1) {
            throw new Error(
                'User account could not be activated.',
            );
        }
    }
}