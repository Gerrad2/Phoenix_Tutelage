import { Controller, Get, NotFoundException, Req, UseGuards } from '@nestjs/common';
import { pool } from '../db';
import { SessionGuard } from '../session/session.guard';

// Every route here needs a valid session. The guard runs first.
@Controller('me')
@UseGuards(SessionGuard)
export class MeController {
    // GET /me/profile
    // Returns the profile of the person who owns the token. Nothing else.
    @Get('profile')
    async profile(@Req() req: { user: { id: string } }) {
        // The user id comes from the verified token, never from the URL.
        // So a student cannot ask for someone else's profile by changing the URL.
        const r = await pool.query(
            `select display_name, avatar_url, exam_year, theme
       from public.user_profiles where user_id = $1`,
            [req.user.id],
        );
        // No row means this account has no profile yet.
        if (r.rowCount === 0) throw new NotFoundException();
        // Only the four fields we chose are returned, never the whole row.
        return r.rows[0];
    }
}