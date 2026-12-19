import {
    Body,
    Controller,
    HttpCode,
    HttpStatus,
    Post,
    Res,
} from '@nestjs/common';

import { Response } from 'express';
import { LoginService, LoginDto } from './login.service';

@Controller('auth')
export class LoginController {
    constructor(
        private readonly loginService: LoginService,
    ) { }

    @Post('login')
    @HttpCode(HttpStatus.OK)
    async login(
        @Body() dto: LoginDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const result = await this.loginService.login(dto);

        const isProduction = process.env.NODE_ENV === 'production';

        // Store authentication tokens in HTTP-only cookies.
        response.cookie('phoenix_access', result.accessToken, {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            path: '/',
            maxAge: 10 * 60 * 1000,
        });

        response.cookie('phoenix_refresh', result.refreshToken, {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            path: '/',
            maxAge: 30 * 24 * 60 * 60 * 1000,
        });

        return {
            success: true,
            message: 'Login successful.',
            userId: result.userId,
            sessionId: result.sessionId,
        };
    }
}