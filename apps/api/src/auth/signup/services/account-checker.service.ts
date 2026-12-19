import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

/**
 * Represents an existing account retrieved from the database.
 *
 * These fields match the public.auth_users table.
 */
export interface ExistingAccount {
    id: string;
    email: string;
    status:
    | 'pending_verification'
    | 'active'
    | 'suspended'
    | 'locked'
    | 'deleted';
    email_verified_at: Date | null;
    deleted_at: Date | null;
}

@Injectable()
export class AccountCheckerService {

    /**
     * Finds an account using its normalized email address.
     *
     * FOR UPDATE locks an existing matching row until the
     * surrounding database transaction finishes.
     *
     * This helps prevent conflicting operations on the same
     * existing account during signup.
     *
     * Returns null when no account exists.
     */
    async findByEmail(
        client: PoolClient,
        email: string,
    ): Promise<ExistingAccount | null> {

        const result = await client.query<ExistingAccount>(
            `
            SELECT
                id,
                email,
                status,
                email_verified_at,
                deleted_at
            FROM public.auth_users
            WHERE email = $1
            FOR UPDATE
            `,
            [email],
        );

        return result.rows[0] ?? null;
    }
}