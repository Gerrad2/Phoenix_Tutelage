import { Logger } from '@nestjs/common';
import { Resend } from 'resend';

const logger = new Logger('Mailer');

const EMAIL_MODE = (process.env.EMAIL_MODE ?? 'console').toLowerCase();

const APP_URL = process.env.APP_URL;

const EMAIL_FROM =
    process.env.EMAIL_FROM ??
    'Phoenix Tutelage <onboarding@resend.dev>';

const RESEND_API_KEY = process.env.RESEND_API_KEY;

const resend = RESEND_API_KEY
    ? new Resend(RESEND_API_KEY)
    : null;

// Prevent console email mode in production.
if (
    process.env.NODE_ENV === 'production' &&
    EMAIL_MODE === 'console'
) {
    throw new Error(
        'EMAIL_MODE=console is not allowed in production.',
    );
}

// Generate application links.
function generateLink(
    path: string,
    token?: string,
): string {
    if (!APP_URL) {
        throw new Error('APP_URL is not configured.');
    }

    const url = new URL(path, APP_URL);

    if (token) {
        url.searchParams.set('token', token);
    }

    return url.toString();
}

// Shared email sender.
async function sendEmail(
    to: string,
    subject: string,
    text: string,
    html: string,
): Promise<void> {
    // DEVELOPMENT MODE
    if (EMAIL_MODE === 'console') {
        logger.log(`[DEV ONLY] Email recipient: ${to}`);
        logger.log(`[DEV ONLY] Subject: ${subject}`);
        logger.log(text);

        return;
    }

    // RESEND MODE
    if (EMAIL_MODE === 'resend') {
        if (!resend) {
            throw new Error(
                'RESEND_API_KEY is missing or invalid.',
            );
        }

        const { data, error } = await resend.emails.send({
            from: EMAIL_FROM,
            to,
            subject,
            text,
            html,
        });

        if (error) {
            logger.error(
                `Email delivery failed: ${error.message}`,
            );

            throw new Error(error.message);
        }

        logger.log(
            `Email successfully sent to ${to}. ID: ${data?.id}`,
        );

        return;
    }

    throw new Error(
        `Unsupported EMAIL_MODE: ${EMAIL_MODE}`,
    );
}

// ============================================
// SIGNUP AND RESEND VERIFICATION EMAIL
// ============================================

export async function sendSignupEmail(
    to: string,
    rawToken: string,
): Promise<void> {
    const link = generateLink(
        '/verify-email',
        rawToken,
    );

    await sendEmail(
        to,
        'Confirm your Phoenix Tutelage account',

        `
Welcome to Phoenix Tutelage!

Thank you for creating an account.

Confirm your email address using the link below:

${link}

This confirmation link expires in 5 minutes.

Phoenix Tutelage
Arena for Building Academic Warlords.
        `.trim(),

        `
        <div style="
            font-family: Arial, sans-serif;
            background: #f3f6fd;
            padding: 30px;
        ">
            <div style="
                max-width: 520px;
                margin: auto;
                background: #ffffff;
                padding: 35px;
                border-radius: 14px;
            ">
                <h1 style="color: #061b49;">
                    Welcome to Phoenix Tutelage!
                </h1>

                <p style="color: #66758f;">
                    Thank you for creating an account.
                    Confirm your email address to get started.
                </p>

                <div style="
                    text-align: center;
                    margin: 30px 0;
                ">
                    <a href="${link}" style="
                        display: inline-block;
                        background: #061b49;
                        color: #ffffff;
                        padding: 14px 26px;
                        border-radius: 8px;
                        text-decoration: none;
                        font-weight: bold;
                    ">
                        Confirm Email Address
                    </a>
                </div>

                <p style="
                    color: #66758f;
                    font-size: 13px;
                ">
                    This confirmation link expires in 5 minutes.
                </p>

                <p style="
                    color: #66758f;
                    font-size: 13px;
                ">
                    If the button doesn't work, copy this link:
                </p>

                <a href="${link}" style="
                    word-break: break-all;
                    font-size: 12px;
                ">
                    ${link}
                </a>

                <hr style="
                    border: 0;
                    border-top: 1px solid #e2e8f4;
                    margin: 30px 0;
                ">

                <strong style="color: #061b49;">
                    Phoenix Tutelage
                </strong>

                <p style="
                    color: #66758f;
                    font-size: 12px;
                ">
                    Arena for Building Academic Warlords.
                </p>
            </div>
        </div>
        `,
    );
}

// ============================================
// EXISTING ACCOUNT NOTIFICATION
// ============================================

export async function sendExistingAccountNotice(
    to: string,
): Promise<void> {
    await sendEmail(
        to,
        'Phoenix Tutelage account notification',

        `
An attempt was made to register an account using this email address.

If you already have a Phoenix Tutelage account, you can sign in.

If you did not make this request, you can ignore this email.
        `.trim(),

        `
        <div style="
            font-family: Arial, sans-serif;
            padding: 30px;
        ">
            <h2 style="color: #061b49;">
                Phoenix Tutelage
            </h2>

            <p>
                An attempt was made to register using this email address.
            </p>

            <p>
                If you already have an account, you can sign in.
            </p>

            <p>
                If you did not make this request, you can ignore this email.
            </p>
        </div>
        `,
    );
}

// ============================================
// PASSWORD RESET EMAIL
// ============================================

export async function sendPasswordResetEmail(
    to: string,
    rawToken: string,
): Promise<void> {
    const link = generateLink(
        '/reset-password',
        rawToken,
    );

    await sendEmail(
        to,
        'Reset your Phoenix Tutelage password',

        `
We received a request to reset your password.

Use the link below to continue:

${link}

If you did not request this, you can ignore this email.
        `.trim(),

        `
        <div style="
            font-family: Arial, sans-serif;
            padding: 30px;
        ">
            <h2 style="color: #061b49;">
                Password Reset
            </h2>

            <p>
                We received a request to reset your password.
            </p>

            <a href="${link}" style="
                display: inline-block;
                background: #061b49;
                color: #ffffff;
                padding: 14px 24px;
                border-radius: 8px;
                text-decoration: none;
            ">
                Reset Password
            </a>

            <p style="
                color: #66758f;
                font-size: 13px;
            ">
                If you did not request this, you can ignore this email.
            </p>
        </div>
        `,
    );
}