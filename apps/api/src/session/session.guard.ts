import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';

import {
    SESSION_COOKIE,
    verifySessionToken,
} from './verify-session';

@Injectable()
export class SessionGuard implements CanActivate {
    async canActivate(ctx: ExecutionContext): Promise<boolean> {
        const req = ctx.switchToHttp().getRequest();

        const authorization = req.headers.authorization;

        const bearerToken = authorization?.startsWith('Bearer ')
            ? authorization.slice(7)
            : null;

        const cookieHeader = req.headers.cookie ?? '';

        const cookie = cookieHeader
            .split(';')
            .map((part: string) => part.trim())
            .find((part: string) =>
                part.startsWith(`${SESSION_COOKIE}=`),
            );

        const cookieToken = cookie
            ? decodeURIComponent(
                cookie.substring(SESSION_COOKIE.length + 1),
            )
            : null;

        const token = cookieToken || bearerToken;

        if (!token) {
            throw new UnauthorizedException();
        }

        const session = await verifySessionToken(token);

        if (!session) {
            throw new UnauthorizedException();
        }

        req.user = {
            id: session.userId,
            sessionId: session.sessionId,
        };

        return true;
    }
}