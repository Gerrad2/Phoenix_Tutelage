import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

@Injectable()
export class ProfileCreatorService {

    /**
     * Creates the user's basic profile.
     *
     * The user_id connects this profile to auth_users.
     * The database automatically supplies the theme and timestamps.
     */
    async create(
        client: PoolClient,
        userId: string,
        fullName: string,
        dateOfBirth: string,
    ): Promise<void> {

        await client.query(
            `
            INSERT INTO public.user_profiles (
                user_id,
                display_name,
                date_of_birth
            )
            VALUES ($1, $2, $3)
            `,
            [userId, fullName.trim(), dateOfBirth],
        );
    }
}