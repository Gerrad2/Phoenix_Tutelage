import {
    BadRequestException,
    Body,
    Controller,
    HttpCode,
    HttpStatus,
    Logger,
    Post,
    Req,
    UseGuards,
} from '@nestjs/common';

import { Request } from 'express';
import { pool } from '../db';
import { OtpService } from './otp.service';
import { PasswordResetService } from './password-reset.service';
import { SessionGuard } from '../session/session.guard';

interface AuthenticatedRequest extends Request {
    user: {
        id: string;
        sessionId: string;
    };
}

@Controller('auth/otp')
export class OtpController {
    private readonly logger = new Logger(OtpController.name);

    constructor(
        private readonly otpService: OtpService,
        private readonly passwordResetService: PasswordResetService,
    ) { }

    /**
     * Request a password-reset OTP.
     *
     * Always returns a generic response to avoid revealing
     * whether an email address belongs to an account.
     */
    @Post('password-reset/request')
    @HttpCode(HttpStatus.OK)
    async requestPasswordReset(
        @Body() body: { email?: string },
        @Req() req: Request,
    ) {
        const email = String(body.email ?? '')
            .trim()
            .toLowerCase();

        if (
            !email ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return {
                ok: true,
                message:
                    'If an eligible account exists, an OTP request will be processed.',
            };
        }

        try {
            const result = await pool.query(
                `
                SELECT id
                FROM public.auth_users
                WHERE email = $1
                  AND status = 'active'
                  AND email_verified_at IS NOT NULL
                  AND deleted_at IS NULL
                LIMIT 1
                `,
                [email],
            );

            if (result.rowCount) {
                await this.otpService.issueEmailOtp(
                    result.rows[0].id,
                    'password_reset',
                    req.ip,
                );
            }
        } catch (error) {
            this.logger.warn(
                'Password-reset OTP request could not be processed.',
            );
        }

        return {
            ok: true,
            message:
                'If an eligible account exists, an OTP request will be processed.',
        };
    }

    /**
     * Verify the password-reset OTP.
     *
     * Returns a temporary reset grant if verification succeeds.
     */
    @Post('password-reset/verify')
    @HttpCode(HttpStatus.OK)
    async verifyPasswordResetOtp(
        @Body()
        body: {
            email?: string;
            code?: string;
        },
    ) {
        const email = String(body.email ?? '')
            .trim()
            .toLowerCase();

        const code = String(body.code ?? '').trim();

        if (
            !email ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            throw new BadRequestException(
                'Enter a valid email address.',
            );
        }

        if (!/^\d{6}$/.test(code)) {
            throw new BadRequestException(
                'Enter a valid six-digit OTP.',
            );
        }

        return this.passwordResetService.verifyResetOtp(
            email,
            code,
        );
    }

    /**
     * Complete password reset using the temporary reset grant.
     */
    @Post('password-reset/complete')
    @HttpCode(HttpStatus.OK)
    async completePasswordReset(
        @Body()
        body: {
            resetGrant?: string;
            newPassword?: string;
            confirmPassword?: string;
        },
    ) {
        const resetGrant = String(body.resetGrant ?? '');
        const newPassword = String(body.newPassword ?? '');
        const confirmPassword = String(body.confirmPassword ?? '');

        if (
            newPassword.length < 8 ||
            newPassword.length > 128
        ) {
            throw new BadRequestException(
                'Your new password must be between 8 and 128 characters.',
            );
        }

        if (newPassword !== confirmPassword) {
            throw new BadRequestException(
                'Your passwords do not match.',
            );
        }

        return this.passwordResetService.completePasswordReset(
            resetGrant,
            newPassword,
        );
    }

    /**
     * Request a password-change OTP.
     *
     * The user must already be authenticated.
     */
    @Post('password-change/request')
    @UseGuards(SessionGuard)
    @HttpCode(HttpStatus.OK)
    async requestPasswordChange(
        @Req() req: AuthenticatedRequest,
    ) {
        const result = await this.otpService.issueEmailOtp(
            req.user.id,
            'password_change',
            req.ip,
        );

        return {
            ok: true,
            message: 'Your password-change OTP has been issued.',
            expiresAt: result.expiresAt,
        };
    }
}