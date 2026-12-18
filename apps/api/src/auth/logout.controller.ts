import {
    Controller,
    Post,
    HttpCode,
    Req,
    Res,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { pool } from '../db';
import {
    SESSION_COOKIE,
    verifySessionToken,
} from '../session/verify-session';

@Controller('auth')
export class LogoutController {
    @Post('logout')
    @HttpCode(200)
    async logout(
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ) {
        const cookies = request.headers.cookie ?? '';

        const sessionCookie = cookies
            .split(';')
            .map((cookie) => cookie.trim())
            .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));

        const cookieToken = sessionCookie
            ? decodeURIComponent(
                sessionCookie.substring(SESSION_COOKIE.length + 1),
            )
            : null;

        const authorization = request.headers.authorization;

        const bearerToken = authorization?.startsWith('Bearer ')
            ? authorization.substring(7)
            : null;

        const token = cookieToken || bearerToken;

        if (token) {
            try {
                const session = await verifySessionToken(token);

                if (session) {
                    await pool.query(
                        `UPDATE public.auth_sessions
                         SET revoked_at = now(),
                             revoked_reason = 'logout'
                         WHERE id = $1
                           AND user_id = $2
                           AND revoked_at IS NULL`,
                        [session.sessionId, session.userId],
                    );
                }
            } catch {
                // Continue to clear the cookie if the session is invalid.
            }
        }

        response.clearCookie(SESSION_COOKIE, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
        });

        return {
            ok: true,
            message: 'You have signed out successfully.',
        };
    }
}