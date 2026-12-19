"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { apiRequest } from "../../../lib/api";

type VerificationStatus = "loading" | "success" | "error";

export default function VerifyEmailPage() {
    const [status, setStatus] = useState<VerificationStatus>("loading");
    const [message, setMessage] = useState(
        "Please wait while we confirm your email address."
    );

    const [email, setEmail] = useState("");
    const [resending, setResending] = useState(false);
    const [resendMessage, setResendMessage] = useState("");
    const [countdown, setCountdown] = useState(0);
    const verificationStarted = useRef(false);

    // Verify the email address using the URL token.
    useEffect(() => {
        // Prevent duplicate verification requests.
        if (verificationStarted.current) return;

        verificationStarted.current = true;

        const token = new URLSearchParams(
            window.location.search
        ).get("token");

        if (!token) {
            setStatus("error");
            setMessage("This verification link is missing its token.");
            return;
        }

        apiRequest<{
            success: boolean;
            message: string;
        }>("/auth/email-verification/verify", {
            method: "POST",
            body: JSON.stringify({ token }),
        })
            .then((result) => {
                setStatus("success");
                setMessage(result.message);
            })
            .catch((error: Error) => {
                setStatus("error");
                setMessage(error.message);
            });
    }, []);

    // Resend countdown.
    useEffect(() => {
        if (countdown <= 0) return;

        const timer = window.setTimeout(() => {
            setCountdown((previous) => previous - 1);
        }, 1000);

        return () => window.clearTimeout(timer);
    }, [countdown]);

    // Request another verification email.
    async function handleResend() {
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail) {
            setResendMessage("Enter your email address first.");
            return;
        }

        setResending(true);
        setResendMessage("");

        try {
            const result = await apiRequest<{
                success: boolean;
                message: string;
            }>("/auth/email-verification/resend", {
                method: "POST",
                body: JSON.stringify({
                    email: cleanEmail,
                }),
            });

            setResendMessage(result.message);
            setCountdown(60);

        } catch (error) {
            setResendMessage(
                error instanceof Error
                    ? error.message
                    : "Unable to resend your verification email."
            );
        } finally {
            setResending(false);
        }
    }

    return (
        <main className="phoenix-auth verification-page">
            <div className="auth-background" />

            <div className="check-email-shell verification-shell">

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
                            YOUR JOURNEY CONTINUES
                        </span>

                        <h1>
                            Knowledge is
                            <span> your power.</span>
                        </h1>

                        <p>
                            Your Phoenix journey is built around learning,
                            consistent practice and academic growth.
                            Let's get your account ready.
                        </p>
                    </div>

                    <div className="check-email-footer">
                        LEARN. PRACTISE. ACHIEVE.
                    </div>

                </section>

                {/* RIGHT SECTION */}
                <section className="check-email-panel verification-panel">

                    <div className={`verification-status-icon ${status}`}>
                        {status === "loading" && (
                            <svg viewBox="0 0 64 64" fill="none">
                                <circle
                                    cx="32"
                                    cy="32"
                                    r="22"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    strokeOpacity=".2"
                                />
                                <path
                                    d="M32 10 A22 22 0 0 1 54 32"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                />
                            </svg>
                        )}

                        {status === "success" && (
                            <svg viewBox="0 0 64 64" fill="none">
                                <circle
                                    cx="32"
                                    cy="32"
                                    r="23"
                                    stroke="currentColor"
                                    strokeWidth="3"
                                />
                                <path
                                    d="M20 32L28 40L44 24"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        )}

                        {status === "error" && (
                            <svg viewBox="0 0 64 64" fill="none">
                                <circle
                                    cx="32"
                                    cy="32"
                                    r="23"
                                    stroke="currentColor"
                                    strokeWidth="3"
                                />
                                <path
                                    d="M24 24L40 40M40 24L24 40"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                />
                            </svg>
                        )}
                    </div>

                    <span className="auth-eyebrow">
                        {status === "loading"
                            ? "EMAIL CONFIRMATION"
                            : status === "success"
                                ? "CONFIRMATION COMPLETE"
                                : "CONFIRMATION ISSUE"}
                    </span>

                    <h2>
                        {status === "loading"
                            ? "Verifying your email."
                            : status === "success"
                                ? "You're verified!"
                                : "Verification failed."}
                    </h2>

                    <p
                        className="verification-message"
                        role="status"
                        aria-live="polite"
                    >
                        {message}
                    </p>

                    {status === "loading" && (
                        <div className="verification-notice">
                            <span>ⓘ</span>
                            <p>
                                Please keep this page open while we confirm
                                your email address.
                            </p>
                        </div>
                    )}

                    {status === "success" && (
                        <>
                            <div className="verification-notice success-notice">
                                <span>✓</span>
                                <p>
                                    Your email address has been confirmed.
                                    You can now sign in to Phoenix Tutelage.
                                </p>
                            </div>

                            <Link
                                href="/login"
                                className="check-email-login"
                            >
                                Continue to Login <span>→</span>
                            </Link>
                        </>
                    )}

                    {status === "error" && (
                        <>
                            <div className="verification-notice error-notice">
                                <span>!</span>
                                <p>
                                    Your verification link may have expired
                                    or already been used. You can request
                                    another confirmation link below.
                                </p>
                            </div>

                            <div className="verification-resend">
                                <label htmlFor="verification-email">
                                    Email address
                                </label>

                                <input
                                    id="verification-email"
                                    type="email"
                                    placeholder="Enter your registered email"
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        setResendMessage("");
                                    }}
                                    autoComplete="email"
                                    disabled={resending}
                                />

                                <button
                                    type="button"
                                    className="check-email-login"
                                    onClick={handleResend}
                                    disabled={resending || countdown > 0}
                                >
                                    {resending
                                        ? "Sending..."
                                        : countdown > 0
                                            ? `Resend available in ${countdown}s`
                                            : "Resend Verification Email"}
                                    {!resending && countdown === 0 && (
                                        <span>→</span>
                                    )}
                                </button>

                                {resendMessage && (
                                    <p
                                        className="verification-message"
                                        role="status"
                                        aria-live="polite"
                                    >
                                        {resendMessage}
                                    </p>
                                )}
                            </div>

                            <Link
                                href="/signup"
                                className="verification-back-link"
                            >
                                Return to Sign Up
                            </Link>
                        </>
                    )}

                    {status === "loading" && (
                        <p className="check-email-bottom">
                            Phoenix Tutelage · Your academic journey starts here.
                        </p>
                    )}

                </section>
            </div>
        </main>
    );
}