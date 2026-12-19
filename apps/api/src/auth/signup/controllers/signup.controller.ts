import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';

import { SignupService } from '../services/signup.service';
import { SignupDto } from '../dto/signup.dto';

@Controller('auth/signup')
export class SignupController {
    constructor(
        private readonly signupService: SignupService,
    ) { }

    /**
     * Receives public student and tutor registration requests.
     */
    @Post()
    @HttpCode(HttpStatus.CREATED)
    async signup(@Body() dto: SignupDto) {
        return this.signupService.signup(dto);
    }
}