import { Module } from '@nestjs/common';

import { HealthController } from './health.controller';
import { AuthModule } from './auth/auth.module';

@Module({
    imports: [
        AuthModule,
    ],

    controllers: [
        HealthController,
    ],

    providers: [],
})
export class AppModule { }