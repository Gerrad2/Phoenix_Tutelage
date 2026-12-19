import { Module } from '@nestjs/common';

import { EmailVerificationController } from './controllers/email-verification.controller';

import { EmailVerificationService } from './services/email-verification.service';
import { VerificationTokenCheckerService } from './services/verification-token-checker.service';
import { EmailVerificationCompleterService } from './services/email-verification-completer.service';
import { VerificationEmailResenderService } from './services/verification-email-resender.service';

// Reused signup services.
import { EmailNormalizerService } from '../signup/services/email-normalizer.service';
import { AccountCheckerService } from '../signup/services/account-checker.service';
import { VerificationTokenService } from '../signup/services/verification-token.service';
import { SignupEmailService } from '../signup/services/signup-email.service';

@Module({
    controllers: [
        EmailVerificationController,
    ],

    providers: [
        EmailVerificationService,
        VerificationTokenCheckerService,
        EmailVerificationCompleterService,
        VerificationEmailResenderService,

        // Dependencies reused from the signup module.
        EmailNormalizerService,
        AccountCheckerService,
        VerificationTokenService,
        SignupEmailService,
    ],

    exports: [
        EmailVerificationService,
    ],
})
export class EmailVerificationModule { }