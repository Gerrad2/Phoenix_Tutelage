/**
 * Session controller
 *
 * GET /auth/session
 * Answers one question for the website: is this visitor signed in?
 *
 * It returns only a yes or no. It never returns the user id, the email,
 * or any other account detail.
 */

import { Controller, Get, Req } from '@nestjs/common';
import { SESSION_COOKIE, verifySessionToken } from '../session/verify-session';

// Only the two headers we read. Typed narrowly, so no other request detail is touched.
type RequestHeaders = { headers: { authorization?: string; cookie?: string } };

// Reads "Bearer <token>" from the Authorization header, or returns undefined.
function bearerToken(header: string | undefined): string | undefined {
    return header?.startsWith('Bearer ') ? header.slice(7) : undefined;
}

// Reads one named value from the Cookie header ("a=1; b=2"), or returns undefined.
function cookieValue(header: string | undefined, name: string): string | undefined {
    if (!header) return undefined;
    for (const part of header.split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name) return decodeURIComponent(rest.join('='));
    }
    return undefined;
}

@Controller('auth')
export class SessionController {
    @Get('session')
    async session(@Req() req: RequestHeaders) {
        // The token comes from the cookie the website uses, or from a header for the tests.
        const token =
            cookieValue(req.headers.cookie, SESSION_COOKIE) ?? bearerToken(req.headers.authorization);

        // No token at all: a visitor. No database query is needed.
        if (!token) return { signedIn: false };

        const session = await verifySessionToken(token);
        return { signedIn: session !== null };
    }
}