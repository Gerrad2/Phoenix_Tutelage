import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { SignJWT, jwtVerify, JWTPayload } from 'jose';

@Injectable()
export class AccessTokenService {
    private readonly secret: Uint8Array;
    private readonly issuer: string;
    private readonly audience: string;

    private readonly expiresIn = '10m';

    constructor() {
        const secret = process.env.JWT_SECRET;

        if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
            throw new InternalServerErrorException(
                'JWT_SECRET must contain at least 32 bytes.',
            );
        }

        this.secret = new TextEncoder().encode(secret);

        this.issuer = process.env.JWT_ISSUER || 'phoenix-api';
        this.audience = process.env.JWT_AUDIENCE || 'phoenix-app';
    }

    async createAccessToken(userId: string): Promise<string> {
        if (!userId) {
            throw new InternalServerErrorException(
                'Cannot create an access token without a user ID.',
            );
        }

        const token = await new SignJWT({
            type: 'access',
        })
            .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
            .setSubject(userId)
            .setIssuer(this.issuer)
            .setAudience(this.audience)
            .setIssuedAt()
            .setExpirationTime(this.expiresIn)
            .sign(this.secret);

        return token;
    }

    async verifyAccessToken(token: string): Promise<JWTPayload> {
        try {
            const { payload } = await jwtVerify(token, this.secret, {
                algorithms: ['HS256'],
                issuer: this.issuer,
                audience: this.audience,
            });

            if (
                payload.type !== 'access' ||
                typeof payload.sub !== 'string'
            ) {
                throw new UnauthorizedException('Invalid access token.');
            }

            return payload;
        } catch {
            throw new UnauthorizedException(
                'Your session is invalid or has expired.',
            );
        }
    }
}