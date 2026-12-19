// ============================================
// PHOENIX TUTELAGE
// SIGNUP VALIDATOR SERVICE
// ============================================

import {
    BadRequestException,
    Injectable,
} from '@nestjs/common';

import { SignupDto } from '../dto/signup.dto';

@Injectable()
export class SignupValidatorService {

    validate(data: SignupDto): void {

        // ------------------------------------
        // 1. VALIDATE REQUEST DATA
        // ------------------------------------

        if (!data || typeof data !== 'object') {
            throw new BadRequestException(
                'Invalid signup information.',
            );
        }

        // ------------------------------------
        // 2. CHECK FULL NAME
        // ------------------------------------

        if (
            typeof data.fullName !== 'string' ||
            !data.fullName.trim()
        ) {
            throw new BadRequestException(
                'Please enter your full name.',
            );
        }

        const fullName = data.fullName.trim();

        if (fullName.length > 60) {
            throw new BadRequestException(
                'Your full name cannot exceed 60 characters.',
            );
        }

        // ------------------------------------
        // 3. CHECK EMAIL
        // ------------------------------------

        if (
            typeof data.email !== 'string' ||
            !data.email.trim()
        ) {
            throw new BadRequestException(
                'Please enter your email address.',
            );
        }

        const email = data.email.trim();

        if (email.length > 254) {
            throw new BadRequestException(
                'Your email address is too long.',
            );
        }

        const emailPattern =
            /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

        if (!emailPattern.test(email)) {
            throw new BadRequestException(
                'Please enter a valid email address.',
            );
        }

        // ------------------------------------
        // 4. CHECK PASSWORD
        // ------------------------------------

        if (
            typeof data.password !== 'string' ||
            !data.password
        ) {
            throw new BadRequestException(
                'Please enter a password.',
            );
        }

        if (data.password.length < 8) {
            throw new BadRequestException(
                'Your password must contain at least 8 characters.',
            );
        }

        if (data.password.length > 128) {
            throw new BadRequestException(
                'Your password cannot exceed 128 characters.',
            );
        }

        // ------------------------------------
        // 5. CHECK DATE OF BIRTH
        // ------------------------------------

        if (
            typeof data.dateOfBirth !== 'string' ||
            !data.dateOfBirth
        ) {
            throw new BadRequestException(
                'Please enter your date of birth.',
            );
        }

        // Require YYYY-MM-DD format.
        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        if (!datePattern.test(data.dateOfBirth)) {
            throw new BadRequestException(
                'Please enter a valid date of birth.',
            );
        }

        const birthDate = new Date(
            `${data.dateOfBirth}T00:00:00.000Z`,
        );

        // Check that the date actually exists.
        if (
            Number.isNaN(birthDate.getTime()) ||
            birthDate.toISOString().slice(0, 10) !== data.dateOfBirth
        ) {
            throw new BadRequestException(
                'Please enter a valid date of birth.',
            );
        }

        // Reject future dates.
        const today = new Date().toISOString().slice(0, 10);

        if (data.dateOfBirth > today) {
            throw new BadRequestException(
                'Date of birth cannot be in the future.',
            );
        }

        // ------------------------------------
        // 6. CHECK ACCOUNT TYPE
        // ------------------------------------

        const allowedAccountTypes = [
            'student',
            'tutor',
        ];

        if (
            typeof data.accountType !== 'string' ||
            !allowedAccountTypes.includes(data.accountType)
        ) {
            throw new BadRequestException(
                'Please select a valid account type.',
            );
        }
    }
}