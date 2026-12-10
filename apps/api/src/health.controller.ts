import {
    Controller,
    Get,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import { pool } from './db';

// Every route under /health starts here.
@Controller('health')
export class HealthController {
    // Writes messages to the server terminal, so you can see real errors.
    private readonly logger = new Logger(HealthController.name);

    // GET /health
    // Answers "is the server up?" It does not touch the database.
    @Get()
    async check() {
        return { status: 'ok' };
    }

    // GET /health/db
    // Answers "can the server talk to the database?" It runs a trivial query.
    @Get('db')
    async dbCheck() {
        try {
            const result = await pool.query<{ ok: boolean }>('select true as ok');
            return { status: 'ok', db: result.rows[0]?.ok === true };
        } catch (err) {
            // Print the real error to the server terminal. The browser gets only
            // a generic message, so no internal details leak out.
            this.logger.error('DB CHECK FAILED', err instanceof Error ? err.stack : String(err));
            throw new InternalServerErrorException('db check failed');
        }
    }
}