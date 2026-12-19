import { Logger } from '@nestjs/common';
import { Resend } from 'resend';

const logger = new Logger('Mailer');

export async function sendSignupEmail(
    to: string,
    rawToken: string,
): Promise<void> {
    const mode = (process.env.EMAIL_MODE ?? 'console').toLowerCase();

    const appUrl = process.env.APP_URL;

    if (!appUrl) {
        throw new Error('APP_URL is not configured.');
    }

    const verificationUrl = new URL('/verify-email', appUrl);
    verificationUrl.searchParams.set('token', rawToken);

    const confirmationLink = verificationUrl.toString();

    // =========================================
    // DEVELOPMENT MODE
    // =========================================

    if (mode === 'console') {
        logger.log(
            `[DEV ONLY] Confirmation link for ${to}: ${confirmationLink}`,
        );

        return;
    }

    // =========================================
    // RESEND EMAIL PROVIDER
    // =========================================

    if (mode === 'resend') {
        const apiKey = process.env.RESEND_API_KEY;
        const from = process.env.EMAIL_FROM;

        if (!apiKey) {
            throw new Error('RESEND_API_KEY is not configured.');
        }

        if (!from) {
            throw new Error('EMAIL_FROM is not configured.');
        }

        const resend = new Resend(apiKey);

        const { data, error } = await resend.emails.send({
            from,
            to,
            subject: 'Confirm your Phoenix Tutelage account',

            text: `
Welcome to Phoenix Tutelage!

Thank you for creating an account.

Please confirm your email address using the link below:

${confirmationLink}

This confirmation link expires in 5 minutes.

If you did not create this account, you can ignore this email.

Phoenix Tutelage
Arena for Building Academic Warlords.
            `.trim(),

            html: `
                <div style="
                    background-color: #f3f6fd;
                    padding: 35px 15px;
                    font-family: Arial, sans-serif;
                ">
                    <div style="
                        max-width: 520px;
                        margin: auto;
                        background: #ffffff;
                        padding: 35px;
                        border-radius: 14px;
                    ">
                        <h1 style="
                            color: #061b49;
                            margin-bottom: 8px;
                        ">
                            Welcome to Phoenix Tutelage!
                        </h1>

                        <p style="color: #66758f;">
                            Thank you for creating an account.
                            We're glad to have you here.
                        </p>

                        <p style="color: #102754;">
                            Confirm your email address by clicking
                            the button below.
                        </p>

                        <div style="text-align: center; margin: 30px 0;">
                            <a
                                href="${confirmationLink}"
                                style="
                                    display: inline-block;
                                    background: #061b49;
                                    color: #ffffff;
                                    padding: 14px 28px;
                                    border-radius: 8px;
                                    text-decoration: none;
                                    font-weight: bold;
                                "
                            >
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
                            If the button doesn't work, copy this link
                            into your browser:
                        </p>

                        <p style="
                            font-size: 12px;
                            word-break: break-all;
                        ">
                            <a href="${confirmationLink}">
                                ${confirmationLink}
                            </a>
                        </p>

                        <hr style="
                            border: none;
                            border-top: 1px solid #e2e8f4;
                            margin: 30px 0;
                        " />

                        <p style="
                            color: #061b49;
                            font-weight: bold;
                            margin-bottom: 5px;
                        ">
                            Phoenix Tutelage
                        </p>

                        <p style="
                            color: #66758f;
                            font-size: 12px;
                            margin-top: 0;
                        ">
                            Arena for Building Academic Warlords.
                        </p>
                    </div>
                </div>
            `,
        });

        if (error) {
            logger.error(
                `Resend failed to send confirmation email to ${to}: ${error.message}`,
            );

            throw new Error(
                `Confirmation email could not be sent: ${error.message}`,
            );
        }

        logger.log(
            `Confirmation email successfully sent to ${to}. Email ID: ${data.id}`,
        );

        return;
    }

    throw new Error(
        `Unsupported EMAIL_MODE: ${mode}. Use "console" or "resend".`,
    );
}