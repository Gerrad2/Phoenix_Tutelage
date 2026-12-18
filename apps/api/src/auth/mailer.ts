/**
 * Email sending
 *
 * The one place that sends email. Right now there is no provider, so in
 * development the email is printed to the terminal. When a provider is chosen,
 * only this file changes; the sign-up route does not.
 */

import { Logger } from '@nestjs/common';

const logger = new Logger('Mailer');

// Which way email is sent. "console" = print it. Anything else needs a provider, not yet built.
const MODE = process.env.EMAIL_MODE ?? 'console';

// Safety check at startup: refuse to run in production with no real email sender.
// Without this, sign-up would look successful while no email ever arrives.
if (process.env.NODE_ENV === 'production' && MODE === 'console') {
    throw new Error('EMAIL_MODE=console is not allowed in production. Configure a real email provider first.');
}

// Sends the confirmation email. rawToken is the secret part of the link; only the link carries it.
export async function sendSignupEmail(to: string, rawToken: string): Promise<void> {
    const link = `${process.env.APP_URL}/verify-email?token=${rawToken}`;

    if (MODE === 'console') {
        logger.log(`[DEV ONLY] Confirmation link for ${to}: ${link}`);
        return;
    }
    throw new Error(`No email provider is configured for EMAIL_MODE=${MODE}.`);
}

// Tells the real owner of an email that someone tried to sign up with it.
// Sent instead of creating a duplicate account.
export async function sendExistingAccountNotice(to: string): Promise<void> {
    if (MODE === 'console') {
        logger.log(`[DEV ONLY] Existing-account notice would be sent to ${to}`);
        return;
    }
    throw new Error(`No email provider is configured for EMAIL_MODE=${MODE}.`);
}

/**
 * Sends a password reset email.
 *
 * In development, the reset link is printed to the API terminal.
 * A real email provider will be connected later.
 */
export async function sendPasswordResetEmail(
    to: string,
    rawToken: string,
): Promise<void> {
    const link = `${process.env.APP_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;

    if (MODE === 'console') {
        logger.log(`[DEV ONLY] Password reset link for ${to}: ${link}`);
        return;
    }

    throw new Error(`No email provider is configured for EMAIL_MODE=${MODE}.`);
}