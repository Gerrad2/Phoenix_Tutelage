/**
 * App module
 *
 * The root of the API. It lists every controller (the web addresses the API answers)
 * and every provider (the services those controllers use).
 *
 * Rule: if a controller's constructor asks for a service, that service must be
 * listed in "providers" here. Otherwise NestJS cannot start.
 */

import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { MeController } from './me/me.controller';
import { SessionController } from './auth/session.controller';
import { AuthController } from './auth/auth.controller';
import { SignupService } from './auth/signup.service';
import { EmailVerificationController } from './auth/email-verification.controller';
import { EmailVerificationService } from './auth/email-verification.service';

@Module({
    imports: [],
    controllers: [
        HealthController,
        MeController,
        SessionController,
        AuthController,
        EmailVerificationController,
    ],
    providers: [
        SignupService,
        EmailVerificationService,
    ],
})
export class AppModule { }