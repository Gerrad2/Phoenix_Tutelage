/**
 * Email verification controller
 *
 * Handles requests to verify a user's email address.
 */

import {
    Controller,
    Get,
    Query,
    BadRequestException,
} from '@nestjs/common';

import { EmailVerificationService } from './email-verification.service';

@Controller('auth')
export class EmailVerificationController {
    constructor(
        private readonly verification: EmailVerificationService,
    ) { }

    /**
     * GET /auth/verify-email?token=...
     */
    @Get('verify-email')
    async verifyEmail(@Query('token') token?: string) {
        if (!token) {
            throw new BadRequestException(
                'Verification token is required.',
            );
        }

        return this.verification.verifyEmail(token);
    }
}