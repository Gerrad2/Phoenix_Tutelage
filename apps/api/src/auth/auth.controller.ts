/**
 * Auth controller
 *
 * The web address the sign-up page calls: POST /auth/signup.
 * This file only checks the shape of the request. The work happens in SignupService.
 */

import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { SignupService } from './signup.service';

// The same rules as the browser (lib/validation.ts). The server check is the one that counts.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const MAX_EMAIL = 254;

// Checks the body and returns clean values. Throws a plain message if something is wrong.
function parseSignupBody(body: unknown): { email: string; password: string } {
    const raw = (body ?? {}) as Record<string, unknown>;

    // The body must hold two text values. Anything else is refused.
    if (typeof raw['email'] !== 'string' || typeof raw['password'] !== 'string') {
        throw new BadRequestException('Enter your email and password.');
    }

    const email = raw['email'].trim().toLowerCase();
    const password = raw['password'];

    if (email.length === 0 || email.length > MAX_EMAIL || !EMAIL_PATTERN.test(email)) {
        throw new BadRequestException('Enter a valid email address.');
    }
    if (password.length < MIN_PASSWORD) {
        throw new BadRequestException(`Use at least ${MIN_PASSWORD} characters.`);
    }
    if (password.length > MAX_PASSWORD) {
        throw new BadRequestException('That password is too long.');
    }

    return { email, password };
}

@Controller('auth')
export class AuthController {
    constructor(private readonly signup: SignupService) { }

    // POST /auth/signup
    // HttpCode(200): the reply is a normal success, the same for every valid request.
    @Post('signup')
    @HttpCode(200)
    async register(@Body() body: unknown) {
        const { email, password } = parseSignupBody(body);
        return this.signup.signup(email, password);
    }
}