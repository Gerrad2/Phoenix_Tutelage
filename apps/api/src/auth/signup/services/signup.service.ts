import {
    Injectable,
    ConflictException,
    ForbiddenException,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';

import { PoolClient } from 'pg';
import { pool } from '../../../db';

import { SignupDto } from '../dto/signup.dto';

import { SignupValidatorService } from './signup-validator.service';
import { EmailNormalizerService } from './email-normalizer.service';
import { AccountCheckerService } from './account-checker.service';
import { PasswordHasherService } from './password-hasher.service';
import { AccountCreatorService } from './account-creator.service';
import { ProfileCreatorService } from './profile-creator.service';
import { RoleAssignerService } from './role-assigner.service';
import { PasswordCredentialCreatorService } from './password-credential-creator.service';
import { VerificationTokenService } from './verification-token.service';
import { SignupEmailService } from './signup-email.service';

@Injectable()
export class SignupService {
    private readonly logger = new Logger(SignupService.name);

    constructor(
        private readonly validator: SignupValidatorService,
        private readonly emailNormalizer: EmailNormalizerService,
        private readonly accountChecker: AccountCheckerService,
        private readonly passwordHasher: PasswordHasherService,
        private readonly accountCreator: AccountCreatorService,
        private readonly profileCreator: ProfileCreatorService,
        private readonly roleAssigner: RoleAssignerService,
        private readonly credentialCreator: PasswordCredentialCreatorService,
        private readonly tokenService: VerificationTokenService,
        private readonly emailService: SignupEmailService,
    ) { }

    async signup(dto: SignupDto) {
        // 1. Validate the submitted information.
        this.validator.validate(dto);

        // 2. Normalize the email address.
        const email = this.emailNormalizer.normalize(dto.email);

        // Information needed after the database transaction.
        let verificationToken = '';
        let responseMessage = '';

        // 3. Obtain a connection from the shared PostgreSQL pool.
        const client: PoolClient = await pool.connect();

        try {
            // Start the database transaction.
            await client.query('BEGIN');

            // 4. Check whether this email already belongs to an account.
            const existingAccount =
                await this.accountChecker.findByEmail(client, email);

            if (existingAccount) {

                // Deleted accounts cannot use the normal signup flow.
                if (
                    existingAccount.status === 'deleted' ||
                    existingAccount.deleted_at !== null
                ) {
                    throw new ConflictException(
                        'This email cannot be used to create an account.',
                    );
                }

                // Existing verified accounts must use login.
                if (existingAccount.email_verified_at !== null) {
                    throw new ConflictException(
                        'An account already exists with this email. Please log in.',
                    );
                }

                // Pending accounts receive a fresh verification link.
                if (
                    existingAccount.status === 'pending_verification'
                ) {
                    const generatedToken =
                        await this.tokenService.generate(
                            client,
                            existingAccount.id,
                            email,
                        );

                    verificationToken = generatedToken.token;

                    responseMessage =
                        'A new verification link has been prepared for your email.';
                } else {
                    // Suspended, locked, or otherwise unavailable accounts.
                    throw new ForbiddenException(
                        'This account is currently unavailable. Please contact support.',
                    );
                }

            } else {

                // 5. Hash the password.
                const passwordHash =
                    await this.passwordHasher.hash(dto.password);

                // 6. Create the authentication account.
                const account = await this.accountCreator.create(
                    client,
                    email,
                );

                // 7. Store the password credentials.
                await this.credentialCreator.create(
                    client,
                    account.id,
                    passwordHash,
                );

                // 8. Create the user's basic profile.
                await this.profileCreator.create(
                    client,
                    account.id,
                    dto.fullName,
                    dto.dateOfBirth,
                );

                // 9. Assign the requested public signup role.
                await this.roleAssigner.assign(
                    client,
                    account.id,
                    dto.accountType,
                );

                // 10. Generate the email verification token.
                const generatedToken =
                    await this.tokenService.generate(
                        client,
                        account.id,
                        email,
                    );

                verificationToken = generatedToken.token;

                responseMessage =
                    'Your account has been created. Please check your email to verify it.';
            }

            // Save all database changes together.
            await client.query('COMMIT');

        } catch (error) {

            // Undo database changes if anything failed.
            await client.query('ROLLBACK').catch(() => undefined);

            // Handle duplicate-email race conditions.
            if (
                typeof error === 'object' &&
                error !== null &&
                'code' in error &&
                error.code === '23505'
            ) {
                throw new ConflictException(
                    'An account already exists with this email. Please try logging in.',
                );
            }

            throw error;

        } finally {

            // Always return the connection to the pool.
            client.release();
        }

        // 11. Send the verification email after committing.
        // This prevents email delivery problems from rolling back
        // an otherwise successfully created account.
        try {
            await this.emailService.sendVerificationEmail(
                email,
                verificationToken,
            );
        } catch (error) {
            this.logger.error(
                'Failed to send signup verification email.',
                error instanceof Error ? error.stack : String(error),
            );

            throw new InternalServerErrorException(
                'Your account is saved, but the verification email could not be sent. Please request another verification email.',
            );
        }

        return {
            success: true,
            message: responseMessage,
        };
    }
}