import {
    Controller,
    Get,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import { pool } from './db';

@Controller('health')
export class HealthController {
    private readonly logger = new Logger(HealthController.name);

    @Get()
    async check() {
        return { status: 'ok' };
    }

    @Get('db')
    async dbCheck() {
        try {
            const result = await pool.query<{ ok: boolean }>(
                'select true as ok',
            );
            return { status: 'ok', db: result.rows[0]?.ok === true };
        } catch (err) {
            this.logger.error('DB CHECK FAILED', err instanceof Error ? err.stack : String(err));
            throw new InternalServerErrorException('db check failed');
        }
    }
}