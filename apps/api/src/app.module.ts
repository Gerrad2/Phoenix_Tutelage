import { Module } from '@nestjs/common';

import { HealthController } from './health.controller';

// Authentication modules.
import { SignupModule } from './auth/signup/signup.module';
import { EmailVerificationModule } from './auth/email-verification/email-verification.module';

@Module({
    imports: [
        SignupModule,
        EmailVerificationModule,
    ],

    controllers: [
        HealthController,
    ],

    providers: [],
})
export class AppModule { }