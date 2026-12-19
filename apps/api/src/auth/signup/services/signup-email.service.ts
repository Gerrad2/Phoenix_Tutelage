import { Injectable } from '@nestjs/common';
import { sendSignupEmail } from '../../mailer';

@Injectable()
export class SignupEmailService {
    async sendVerificationEmail(
        email: string,
        token: string,
    ): Promise<void> {

        // Send the verification email using Phoenix's existing mailer.
        // Awaiting this ensures delivery errors can be handled by the caller.
        await sendSignupEmail(email, token);
    }
}