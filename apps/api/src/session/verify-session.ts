/**
 * Session verification
 *
 * One place that answers: "is this token from a signed-in student?"
 * The guard, the session route and every protected route use this same check.
 *
 * It returns the user and session ids when the token is valid and the session
 * is still live, or null in every other case. It never throws to the caller.
 */

import { jwtVerify } from 'jose';
import { pool } from '../db';

// The name of the cookie that holds the session token. The login route sets it.
export const SESSION_COOKIE = 'phoenix_session';

// Settings the token must match. Read from .env. The app refuses to start without them.
const SECRET = process.env.JWT_SECRET;
const ISSUER = process.env.JWT_ISSUER;
const AUDIENCE = process.env.JWT_AUDIENCE;
if (!SECRET || !ISSUER || !AUDIENCE) {
    throw new Error('JWT_SECRET, JWT_ISSUER, JWT_AUDIENCE must be set in .env');
}
// The secret in the byte form the jose library expects.
const key = new TextEncoder().encode(SECRET);

// What a verified request tells us about the student.
export type VerifiedSession = {
    userId: string;
    sessionId: string;
};

/**
 * Checks a raw token string. Returns the session, or null.
 * Use this when the token has already been read from a cookie or header.
 */
export async function verifySessionToken(token: string): Promise<VerifiedSession | null> {
    // Step 1: the token's signature, expiry, issuer and audience must all check out.
    // A forged, altered or expired token fails here.
    let payload: Record<string, unknown>;
    try {
        ({ payload } = await jwtVerify(token, key, {
            algorithms: ['HS256'],
            issuer: ISSUER,
            audience: AUDIENCE,
        }));
    } catch {
        return null;
    }

    // Step 2: the token must name a user (sub) and a session (sid).
    const userId = payload.sub;
    const sessionId = payload.sid;
    if (typeof userId !== 'string' || typeof sessionId !== 'string') return null;

    // Step 3: the session must still be live in the database.
    // Revoked (logged out) or expired sessions are rejected even if the token itself is valid.
    // $1 and $2 are filled by the driver, so user input never becomes part of the SQL text.
    const result = await pool.query(
        `select 1 from public.auth_sessions
     where id = $1 and user_id = $2
       and revoked_at is null and expires_at > now()`,
        [sessionId, userId],
    );
    if ((result.rowCount ?? 0) === 0) return null;

    return { userId, sessionId };
}

/**
 * Checks an Authorization header in the form "Bearer <token>".
 * Kept for the guard and for the command-line tests.
 */
export async function verifySession(authorization: string | undefined): Promise<VerifiedSession | null> {
    if (!authorization?.startsWith('Bearer ')) return null;
    return verifySessionToken(authorization.slice(7));
}