import {
    Body,
    Controller,
    HttpCode,
    HttpStatus,
    Post,
} from '@nestjs/common';

import { EmailVerificationService } from '../services/email-verification.service';
import { VerificationEmailResenderService } from '../services/verification-email-resender.service';

import { VerifyEmailDto } from '../dto/verify-email.dto';
import { ResendVerificationDto } from '../dto/resend-verification.dto';

@Controller('auth/email-verification')
export class EmailVerificationController {

    constructor(
        private readonly verificationService: EmailVerificationService,
        private readonly resenderService: VerificationEmailResenderService,
    ) { }

    /**
     * Verifies a user's email using the submitted token.
     */
    @Post('verify')
    @HttpCode(HttpStatus.OK)
    async verifyEmail(@Body() dto: VerifyEmailDto) {
        return this.verificationService.verify(dto);
    }

    /**
     * Sends another verification email when requested.
     */
    @Post('resend')
    @HttpCode(HttpStatus.OK)
    async resendVerificationEmail(@Body() dto: ResendVerificationDto) {
        return this.resenderService.resend(dto);
    }
}