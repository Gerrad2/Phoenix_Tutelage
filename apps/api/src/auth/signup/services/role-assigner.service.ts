import { BadRequestException, Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';

import { SignupAccountType } from '../dto/signup.dto';

@Injectable()
export class RoleAssignerService {

    /**
     * Assigns the user's initial role.
     *
     * Public signup only permits student and tutor accounts.
     * Privileged roles must be assigned through administration.
     */
    async assign(
        client: PoolClient,
        userId: string,
        accountType: SignupAccountType,
    ): Promise<void> {

        // Only allow roles intended for public registration.
        const allowedRoles: SignupAccountType[] = [
            'student',
            'tutor',
        ];

        if (!allowedRoles.includes(accountType)) {
            throw new BadRequestException('Invalid signup role.');
        }

        await client.query(
            `
            INSERT INTO public.user_roles (
                user_id,
                role_name,
                reason
            )
            VALUES ($1, $2, $3)
            `,
            [
                userId,
                accountType,
                'Initial role assigned during public signup',
            ],
        );
    }
}