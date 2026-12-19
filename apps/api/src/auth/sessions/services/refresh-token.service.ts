import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';

@Injectable()
export class RefreshTokenService {
    private readonly tokenLength = 32;

    /**
     * Generate a cryptographically secure refresh token.
     */
    generateRefreshToken(): string {
        return randomBytes(this.tokenLength).toString('base64url');
    }

    /**
     * Hash a refresh token before storing it in the database.
     */
    hashRefreshToken(token: string): string {
        if (!token || typeof token !== 'string') {
            throw new InternalServerErrorException(
                'Invalid refresh token.',
            );
        }

        return createHash('sha256')
            .update(token)
            .digest('hex');
    }

    /**
     * Compare a presented token against a stored token hash.
     */
    verifyRefreshToken(token: string, storedHash: string): boolean {
        if (!token || !storedHash) {
            return false;
        }

        const tokenHash = this.hashRefreshToken(token);

        return tokenHash === storedHash;
    }
}