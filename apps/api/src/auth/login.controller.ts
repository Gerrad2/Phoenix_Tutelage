import {
    BadRequestException,
    Body,
    Controller,
    HttpCode,
    Post,
    Req,
    Res,
    UnauthorizedException,
    ForbiddenException,
    HttpException,
    HttpStatus,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import { LoginService } from './login.service';
import { SESSION_COOKIE } from '../session/verify-session';

interface LoginBody {
    email: string;
    password: string;
    rememberMe?: boolean;
}

@Controller('auth')
export class LoginController {
    constructor(private readonly loginService: LoginService) { }

    @Post('login')
    @HttpCode(200)
    async login(
        @Body() body: LoginBody,
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ) {
        if (
            !body ||
            typeof body.email !== 'string' ||
            typeof body.password !== 'string'
        ) {
            throw new BadRequestException(
                'Enter your email address and password.',
            );
        }

        const email = body.email.trim().toLowerCase();
        const password = body.password;
        const rememberMe = body.rememberMe === true;

        if (
            !email ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            throw new BadRequestException('Enter a valid email address.');
        }

        if (!password || password.length > 128) {
            throw new BadRequestException('Enter a valid password.');
        }

        try {
            const result = await this.loginService.login(
                email,
                password,
                rememberMe,
                {
                    ipAddress: request.ip,
                    userAgent: request.headers['user-agent'],
                },
            );

            const maxAge = rememberMe
                ? 30 * 24 * 60 * 60 * 1000
                : 24 * 60 * 60 * 1000;

            response.cookie(SESSION_COOKIE, result.token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                path: '/',
                maxAge,
            });

            return {
                ok: true,
                message: 'You have signed in successfully.',
                expiresAt: result.expiresAt,
            };

        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to sign in.';

            if (message.includes('15 minutes')) {
                throw new HttpException(
                    message,
                    HttpStatus.TOO_MANY_REQUESTS,
                );
            }

            if (message.includes('unsuccessful attempts')) {
                throw new HttpException(
                    message,
                    HttpStatus.TOO_MANY_REQUESTS,
                );
            }

            if (message.includes('verify your email')) {
                throw new HttpException(
                    message,
                    HttpStatus.FORBIDDEN,
                );
            }

            if (message.includes('account is not available')) {
                throw new HttpException(
                    message,
                    HttpStatus.FORBIDDEN,
                );
            }

            throw new UnauthorizedException(message);
        }
    }
}