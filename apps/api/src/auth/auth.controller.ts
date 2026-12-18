/**
 * Auth controller
 *
 * The web address the sign-up page calls: POST /auth/signup.
 * This file only checks the shape of the request. The work happens in SignupService.
 */

import {
    BadRequestException,
    Body,
    Controller,
    HttpCode,
    Post,
} from '@nestjs/common';

import {
    SignupService,
    type SignupAccountType,
} from './signup.service';

import { EmailVerificationService } from './email-verification.service';

// Validation rules.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const MAX_EMAIL = 254;
const MAX_NAME = 60;

interface SignupBody {
    email: string;
    password: string;
    fullName: string;
    accountType: SignupAccountType;
    dateOfBirth: string;
}

// Validate and clean the signup request.
function parseSignupBody(body: unknown): SignupBody {
    const raw = (body ?? {}) as Record<string, unknown>;

    if (
        typeof raw['email'] !== 'string' ||
        typeof raw['password'] !== 'string' ||
        typeof raw['fullName'] !== 'string' ||
        typeof raw['accountType'] !== 'string' ||
        typeof raw['dateOfBirth'] !== 'string'
    ) {
        throw new BadRequestException(
            'Complete all required registration fields.',
        );
    }

    const email = raw['email'].trim().toLowerCase();
    const password = raw['password'];
    const fullName = raw['fullName'].trim();
    const accountType = raw['accountType'];
    const dateOfBirth = raw['dateOfBirth'].trim();

    // Email validation.
    if (
        email.length === 0 ||
        email.length > MAX_EMAIL ||
        !EMAIL_PATTERN.test(email)
    ) {
        throw new BadRequestException('Enter a valid email address.');
    }

    // Password validation.
    if (password.length < MIN_PASSWORD) {
        throw new BadRequestException(
            `Use at least ${MIN_PASSWORD} characters.`,
        );
    }

    if (password.length > MAX_PASSWORD) {
        throw new BadRequestException('That password is too long.');
    }

    // Full name validation.
    if (!fullName || fullName.length > MAX_NAME) {
        throw new BadRequestException(
            'Your name must be between 1 and 60 characters.',
        );
    }

    // Date of birth validation.
    if (!DATE_PATTERN.test(dateOfBirth)) {
        throw new BadRequestException('Select a valid date of birth.');
    }

    const year = Number(dateOfBirth.slice(0, 4));
    const month = Number(dateOfBirth.slice(5, 7));
    const day = Number(dateOfBirth.slice(8, 10));

    const parsedDate = new Date(Date.UTC(year, month - 1, day));
    if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day
    ) {
        throw new BadRequestException('Enter a valid date of birth.');
    }

    if (parsedDate.getTime() > Date.now()) {
        throw new BadRequestException(
            'Date of birth cannot be in the future.',
        );
    }

    // Only Student and Tutor registration is publicly permitted.
    if (accountType !== 'student' && accountType !== 'tutor') {
        throw new BadRequestException('Select a valid account type.');
    }

    return {
        email,
        password,
        fullName,
        accountType,
        dateOfBirth,
    };
}

@Controller('auth')
export class AuthController {
    constructor(
        private readonly signup: SignupService,
        private readonly emailVerification: EmailVerificationService,
    ) { }

    // POST /auth/signup
    @Post('signup')
    @HttpCode(200)
    async register(@Body() body: unknown) {
        const {
            email,
            password,
            fullName,
            accountType,
            dateOfBirth,
        } = parseSignupBody(body);

        return this.signup.signup(
            email,
            password,
            fullName,
            accountType,
            dateOfBirth,
        );
    }
    // POST /auth/resend-verification
    @Post('resend-verification')
    @HttpCode(200)
    async resendVerification(@Body() body: unknown) {
        const raw = (body ?? {}) as Record<string, unknown>;

        if (typeof raw['email'] !== 'string') {
            throw new BadRequestException('Enter a valid email address.');
        }

        const email = raw['email'].trim().toLowerCase();

        if (
            email.length > MAX_EMAIL ||
            !EMAIL_PATTERN.test(email)
        ) {
            throw new BadRequestException('Enter a valid email address.');
        }

        return this.emailVerification.resendVerificationEmail(email);
    }
}