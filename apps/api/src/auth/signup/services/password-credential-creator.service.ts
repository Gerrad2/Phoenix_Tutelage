import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

@Injectable()
export class PasswordCredentialCreatorService {
    async create(
        client: PoolClient,
        userId: string,
        passwordHash: string,
    ): Promise<void> {
        await client.query(
            `
            INSERT INTO public.auth_credentials (
                user_id,
                password_hash,
                algorithm,
                memory_kib,
                iterations,
                parallelism,
                password_changed_at,
                failed_attempts
            )
            VALUES ($1, $2, 'argon2id', 19456, 2, 1, NOW(), 0)
            `,
            [userId, passwordHash],
        );
    }
}