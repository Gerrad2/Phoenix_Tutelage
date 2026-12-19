import { Module } from '@nestjs/common';

import { LoginController } from './login.controller';
import { LoginService } from './login.service';

import { SignupModule } from '../signup/signup.module';
import { SessionsModule } from '../sessions/sessions.module';

@Module({
    imports: [
        SignupModule,
        SessionsModule,
    ],
    controllers: [
        LoginController,
    ],
    providers: [
        LoginService,
    ],
})
export class LoginModule { }