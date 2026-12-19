import { Resend } from 'resend';

/**
 * Sends Phoenix Tutelage email verification messages.
 *
 * Development mode: Logs the verification link to the console.
 * Production mode: Sends the email through Resend.
 */
export async function sendSignupEmail(
    to: string,
    rawToken: string,
): Promise<void> {
    const emailMode = process.env.EMAIL_MODE ?? 'resend';

    const appUrl = process.env.APP_URL ?? 'http://localhost:3001';


    let verificationUrl: URL;

    try {
        verificationUrl = new URL('/verify-email', appUrl);
    } catch {
        throw new Error('APP_URL is not a valid URL.');
    }

    verificationUrl.searchParams.set('token', rawToken);

    // Development mode: display the verification link locally.
    if (emailMode === 'console') {
        console.log('\n========== PHOENIX EMAIL VERIFICATION ==========');
        console.log(`Recipient: ${to}`);
        console.log(`Verification link: ${verificationUrl.toString()}`);
        console.log('================================================\n');

        return;
    }

    // Production mode requires valid Resend configuration.
    if (emailMode !== 'resend') {
        throw new Error(`Unsupported email mode: ${emailMode}`);
    }

    const apiKey = process.env.RESEND_API_KEY;
    const emailFrom = process.env.EMAIL_FROM;

    if (!apiKey || !emailFrom) {
        throw new Error(
            'Missing RESEND_API_KEY or EMAIL_FROM environment variable.',
        );
    }

    const resend = new Resend(apiKey);

    const { error } = await resend.emails.send({
        from: emailFrom,
        to,
        subject: 'Verify your Phoenix Tutelage account',

        text: `
Welcome to Phoenix Tutelage!

Please verify your email address using the link below:

${verificationUrl.toString()}

This verification link expires in 5 minutes.

If you did not create this account, you can ignore this email.
        `,

        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
                <h2>Welcome to Phoenix Tutelage!</h2>

                <p>
                    Thank you for creating your Phoenix Tutelage account.
                    Please verify your email address to continue.
                </p>

                <a
                    href="${verificationUrl.toString()}"
                    style="
                        display: inline-block;
                        padding: 14px 24px;
                        background-color: #061b49;
                        color: white;
                        text-decoration: none;
                        border-radius: 8px;
                    "
                >
                    Verify Email Address
                </a>

                <p>This verification link expires in 5 minutes.</p>

                <p>
                    If you did not create this account,
                    you can safely ignore this email.
                </p>

                <p>Phoenix Tutelage Team</p>
            </div>
        `,
    });

    if (error) {
        throw new Error(`Email delivery failed: ${error.message}`);
    }
}