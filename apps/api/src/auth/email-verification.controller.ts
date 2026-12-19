/**
 * Email verification controller
 *
 * Handles email verification and requests for a fresh confirmation email.
 */

import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Post,
    Query,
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

    /**
     * POST /auth/resend-verification
     * Body: { email: string }
     */
    @Post('resend-verification')
    async resendVerificationEmail(
        @Body('email') email?: string,
    ) {
        if (typeof email !== 'string' || !email.trim()) {
            throw new BadRequestException(
                'Email address is required.',
            );
        }

        const cleanEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            throw new BadRequestException(
                'Enter a valid email address.',
            );
        }

        return this.verification.resendVerificationEmail(cleanEmail);
    }
}
