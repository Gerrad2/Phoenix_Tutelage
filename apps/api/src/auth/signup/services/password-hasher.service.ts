import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

@Injectable()
export class PasswordHasherService {

    /**
     * Converts a plain-text password into an Argon2id hash.
     *
     * We never store the original password in the database.
     * Argon2id is deliberately computationally expensive,
     * making password guessing more difficult.
     */
    async hash(password: string): Promise<string> {

        return argon2.hash(password, {
            type: argon2.argon2id,

            // Memory required for each hashing operation.
            memoryCost: 19456,

            // Number of hashing iterations.
            timeCost: 2,

            // Degree of parallelism.
            parallelism: 1,
        });
    }
}