/**
 * Session verification
 *
 * Checks the JWT, database session and account status.
 * Invalid, expired, revoked or unavailable accounts are rejected.
 */

import { jwtVerify } from 'jose';
import { pool } from '../db';

export const SESSION_COOKIE = 'phoenix_session';

const SECRET = process.env.JWT_SECRET;
const ISSUER = process.env.JWT_ISSUER;
const AUDIENCE = process.env.JWT_AUDIENCE;

if (!SECRET || !ISSUER || !AUDIENCE) {
    throw new Error(
        'JWT_SECRET, JWT_ISSUER, JWT_AUDIENCE must be set in .env',
    );
}

const key = new TextEncoder().encode(SECRET);

export type VerifiedSession = {
    userId: string;
    sessionId: string;
};

export async function verifySessionToken(
    token: string,
): Promise<VerifiedSession | null> {
    try {
        // Verify the JWT.
        const { payload } = await jwtVerify(token, key, {
            algorithms: ['HS256'],
            issuer: ISSUER,
            audience: AUDIENCE,
        });

        const userId = payload.sub;
        const sessionId = payload.sid;

        if (
            typeof userId !== 'string' ||
            typeof sessionId !== 'string'
        ) {
            return null;
        }

        // Verify that the session and account are still valid.
        const result = await pool.query(
            `SELECT 1
             FROM public.auth_sessions s
             INNER JOIN public.auth_users u
                ON u.id = s.user_id
             WHERE s.id = $1
               AND s.user_id = $2
               AND s.revoked_at IS NULL
               AND s.expires_at > now()
               AND u.status = 'active'
               AND u.email_verified_at IS NOT NULL
               AND u.deleted_at IS NULL`,
            [sessionId, userId],
        );

        if ((result.rowCount ?? 0) === 0) {
            return null;
        }

        return { userId, sessionId };

    } catch {
        // Invalid JWT or database failure: fail closed.
        return null;
    }
}

/**
 * Checks a Bearer authorization header.
 */
export async function verifySession(
    authorization: string | undefined,
): Promise<VerifiedSession | null> {
    if (!authorization?.startsWith('Bearer ')) {
        return null;
    }

    return verifySessionToken(authorization.slice(7));
}