"use client";

import { useEffect, useRef, useState } from "react";
import type {
    FormEvent,
    KeyboardEvent,
    ClipboardEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../../lib/api";

export default function VerifyOtpPage() {
    const router = useRouter();

    const [otp, setOtp] = useState(["", "", "", "", "", ""]);
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [resendCountdown, setResendCountdown] = useState(60);

    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    // Retrieve the email from the previous page.
    useEffect(() => {
        const savedEmail = sessionStorage.getItem(
            "phoenix_password_reset_email"
        );

        if (!savedEmail) {
            router.replace("/forgot-password");
            return;
        }

        setEmail(savedEmail);
    }, [router]);

    // Resend countdown.
    useEffect(() => {
        if (resendCountdown <= 0) return;

        const timer = setTimeout(() => {
            setResendCountdown((previous) => previous - 1);
        }, 1000);

        return () => clearTimeout(timer);
    }, [resendCountdown]);

    const handleChange = (index: number, value: string) => {
        const digit = value.replace(/\D/g, "").slice(-1);

        const updatedOtp = [...otp];
        updatedOtp[index] = digit;

        setOtp(updatedOtp);
        setMessage("");

        if (digit && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleKeyDown = (
        index: number,
        event: KeyboardEvent<HTMLInputElement>
    ) => {
        if (
            event.key === "Backspace" &&
            !otp[index] &&
            index > 0
        ) {
            inputRefs.current[index - 1]?.focus();
        }

        if (event.key === "ArrowLeft" && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }

        if (event.key === "ArrowRight" && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (
        event: ClipboardEvent<HTMLInputElement>
    ) => {
        event.preventDefault();

        const pastedDigits = event.clipboardData
            .getData("text")
            .replace(/\D/g, "")
            .slice(0, 6);

        if (!pastedDigits) return;

        const updatedOtp = ["", "", "", "", "", ""];

        pastedDigits.split("").forEach((digit, index) => {
            updatedOtp[index] = digit;
        });

        setOtp(updatedOtp);
        setMessage("");

        const nextIndex = Math.min(pastedDigits.length, 5);
        inputRefs.current[nextIndex]?.focus();
    };

    // Verify the OTP with the backend.
    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        const code = otp.join("");

        if (code.length !== 6) {
            setMessage("Please enter your complete six-digit code.");
            return;
        }

        if (!email) {
            setMessage("Your email address could not be found.");
            return;
        }

        if (isSubmitting) return;

        setIsSubmitting(true);
        setMessage("");

        try {
            const response = await apiRequest<{
                ok: boolean;
                resetGrant: string;
                expiresIn: number;
            }>("/auth/otp/password-reset/verify", {
                method: "POST",
                body: JSON.stringify({
                    email,
                    code,
                }),
            });

            if (!response.ok || !response.resetGrant) {
                throw new Error("Code verification failed.");
            }

            sessionStorage.setItem(
                "phoenix_password_reset_grant",
                response.resetGrant
            );

            router.push("/reset-password");
        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : "Unable to verify your code. Please try again."
            );

            setIsSubmitting(false);
        }
    };

    // Request another OTP.
    const handleResend = async () => {
        if (!email || isResending || resendCountdown > 0) return;

        setIsResending(true);
        setMessage("");

        try {
            await apiRequest<{ ok: boolean; message: string }>(
                "/auth/otp/password-reset/request",
                {
                    method: "POST",
                    body: JSON.stringify({ email }),
                }
            );

            setResendCountdown(60);
            setOtp(["", "", "", "", "", ""]);
            inputRefs.current[0]?.focus();

            setMessage(
                "If your account is eligible, a new verification code has been requested."
            );
        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : "Unable to request another code. Please try again."
            );
        } finally {
            setIsResending(false);
        }
    };

    return (
        <main className="phoenix-auth forgot-password-page">
            <div className="auth-background" />

            <div className="check-email-shell forgot-password-shell">

                {/* LEFT SECTION */}
                <section className="check-email-info">

                    <div className="check-email-brand">
                        <Image
                            src="/images/phoenix-logo.png"
                            alt="Phoenix Tutelage"
                            width={58}
                            height={58}
                            priority
                        />

                        <span>Phoenix Tutelage</span>
                    </div>

                    <div className="check-email-intro">
                        <span className="auth-brand-eyebrow">
                            YOUR LEARNING MATTERS
                        </span>

                        <h1>
                            One more
                            <span> step.</span>
                        </h1>

                        <p>
                            Protecting your account is part of protecting
                            your academic journey. Verify your identity
                            so you can get back to learning.
                        </p>
                    </div>

                    <div className="check-email-footer">
                        LEARN. PRACTISE. ACHIEVE.
                    </div>

                </section>

                {/* RIGHT SECTION */}
                <section className="check-email-panel forgot-password-panel">

                    <div className="forgot-password-icon">
                        <svg
                            viewBox="0 0 64 64"
                            fill="none"
                            aria-hidden="true"
                        >
                            <rect
                                x="7"
                                y="14"
                                width="50"
                                height="36"
                                rx="7"
                                stroke="currentColor"
                                strokeWidth="3"
                            />

                            <path
                                d="M9 19L32 36L55 19"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />

                            <circle
                                cx="49"
                                cy="46"
                                r="10"
                                fill="#061b49"
                                stroke="#ffbd24"
                                strokeWidth="2"
                            />

                            <path
                                d="M49 41V46L52 48"
                                stroke="#ffbd24"
                                strokeWidth="2"
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>

                    <span className="auth-eyebrow">
                        IDENTITY VERIFICATION
                    </span>

                    <h2>Verify your email</h2>

                    <p className="forgot-password-description">
                        Enter the six-digit verification code
                        associated with your Phoenix account.

                        {email && (
                            <>
                                <br />
                                <strong>{email}</strong>
                            </>
                        )}
                    </p>

                    <form
                        className="forgot-password-form otp-form"
                        onSubmit={handleSubmit}
                    >

                        <label>Verification Code</label>

                        <div
                            className="otp-grid"
                            role="group"
                            aria-label="Six-digit verification code"
                        >
                            {otp.map((digit, index) => (
                                <input
                                    key={index}
                                    ref={(element) => {
                                        inputRefs.current[index] = element;
                                    }}
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete={
                                        index === 0
                                            ? "one-time-code"
                                            : "off"
                                    }
                                    aria-label={`Digit ${index + 1}`}
                                    value={digit}
                                    maxLength={1}
                                    disabled={isSubmitting}
                                    onChange={(event) =>
                                        handleChange(
                                            index,
                                            event.target.value
                                        )
                                    }
                                    onKeyDown={(event) =>
                                        handleKeyDown(index, event)
                                    }
                                    onPaste={handlePaste}
                                />
                            ))}
                        </div>

                        {message && (
                            <p
                                className="auth-form-message"
                                role="alert"
                            >
                                {message}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting}
                        >
                            {isSubmitting
                                ? "Verifying..."
                                : "Verify Code"}
                            {!isSubmitting && <span>→</span>}
                        </button>

                    </form>

                    <div className="otp-resend-section">
                        <p>Didn't receive a code?</p>

                        <button
                            type="button"
                            className="otp-resend-button"
                            onClick={handleResend}
                            disabled={
                                isResending ||
                                resendCountdown > 0
                            }
                        >
                            {isResending
                                ? "Requesting..."
                                : resendCountdown > 0
                                    ? `Resend Code (${resendCountdown}s)`
                                    : "Resend Code"}
                        </button>
                    </div>

                    <Link
                        href="/forgot-password"
                        className="forgot-password-back"
                    >
                        <span>←</span> Back to Forgot Password
                    </Link>

                    <p className="check-email-bottom">
                        Your account security is important to us.
                    </p>

                </section>
            </div>
        </main>
    );
}