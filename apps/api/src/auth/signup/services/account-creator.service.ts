import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

/**
 * Represents the basic information returned after
 * creating a new authentication account.
 */
export interface CreatedAccount {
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
export class AccountCreatorService {

    /**
     * Creates a new account in the auth_users table.
     *
     * New accounts must begin with pending_verification
     * because users must verify their email before accessing
     * the platform.
     *
     * The database generates the account ID.
     */
    async create(
        client: PoolClient,
        email: string,
    ): Promise<CreatedAccount> {

        const result = await client.query<CreatedAccount>(
            `
            INSERT INTO public.auth_users (
                email,
                status
            )
            VALUES ($1, 'pending_verification')
            RETURNING
                id,
                email,
                status,
                email_verified_at,
                deleted_at
            `,
            [email],
        );

        if (!result.rows[0]) {
            throw new Error('Account creation failed: no account was returned.');
        }

        return result.rows[0];
    }
}