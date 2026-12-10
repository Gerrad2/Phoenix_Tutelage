/**
 * Session guard
 *
 * Put @UseGuards(SessionGuard) on a route to require a signed-in student.
 * The actual check lives in verify-session.ts; this file only turns its
 * answer into "allow" or "401 Unauthorized".
 */

import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { verifySession } from './verify-session';

@Injectable()
export class SessionGuard implements CanActivate {
    async canActivate(ctx: ExecutionContext): Promise<boolean> {
        const req = ctx.switchToHttp().getRequest();

        // Run the shared check on the request's Authorization header.
        const session = await verifySession(req.headers.authorization);
        if (!session) throw new UnauthorizedException();

        // Attach the verified user to the request, so the route can use it.
        req.user = { id: session.userId, sessionId: session.sessionId };
        return true;
    }
}