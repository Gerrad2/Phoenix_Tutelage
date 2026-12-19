import { Module } from '@nestjs/common';

import { SignupModule } from './signup/signup.module';
import { EmailVerificationModule } from './email-verification/email-verification.module';
import { SessionsModule } from './sessions/sessions.module';
import { LoginModule } from './login/login.module';

@Module({
    imports: [
        SignupModule,
        EmailVerificationModule,
        SessionsModule,
        LoginModule,
    ],
    exports: [
        SessionsModule,
    ],
})
export class AuthModule { }