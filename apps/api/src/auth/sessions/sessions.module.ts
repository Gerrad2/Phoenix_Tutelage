import { Module } from '@nestjs/common';

import { AccessTokenService } from './services/access-token.service';
import { RefreshTokenService } from './services/refresh-token.service';
import { SessionCreatorService } from './services/session-creator.service';

@Module({
    providers: [
        AccessTokenService,
        RefreshTokenService,
        SessionCreatorService,
    ],
    exports: [
        AccessTokenService,
        RefreshTokenService,
        SessionCreatorService,
    ],
})
export class SessionsModule { }