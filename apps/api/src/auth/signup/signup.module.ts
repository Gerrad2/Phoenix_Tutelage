import { Module } from '@nestjs/common';

import { SignupController } from './controllers/signup.controller';

import { SignupService } from './services/signup.service';
import { SignupValidatorService } from './services/signup-validator.service';
import { EmailNormalizerService } from './services/email-normalizer.service';
import { AccountCheckerService } from './services/account-checker.service';
import { PasswordHasherService } from './services/password-hasher.service';
import { AccountCreatorService } from './services/account-creator.service';
import { ProfileCreatorService } from './services/profile-creator.service';
import { RoleAssignerService } from './services/role-assigner.service';
import { PasswordCredentialCreatorService } from './services/password-credential-creator.service';
import { VerificationTokenService } from './services/verification-token.service';
import { SignupEmailService } from './services/signup-email.service';

@Module({
    controllers: [
        SignupController,
    ],

    providers: [
        SignupService,
        SignupValidatorService,
        EmailNormalizerService,
        AccountCheckerService,
        PasswordHasherService,
        AccountCreatorService,
        ProfileCreatorService,
        RoleAssignerService,
        PasswordCredentialCreatorService,
        VerificationTokenService,
        SignupEmailService,
    ],

    exports: [
        SignupService,
        EmailNormalizerService,
        AccountCheckerService,
    ],
})
export class SignupModule { }