"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../../lib/api";

export default function ResetPasswordPage() {
    const router = useRouter();

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isCheckingGrant, setIsCheckingGrant] = useState(true);
    const [isSuccess, setIsSuccess] = useState(false);

    // Ensure the user has completed OTP verification.
    useEffect(() => {
        const resetGrant = sessionStorage.getItem(
            "phoenix_password_reset_grant"
        );

        if (!resetGrant) {
            router.replace("/forgot-password");
            return;
        }

        setIsCheckingGrant(false);
    }, [router]);

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setMessage("");

        const resetGrant = sessionStorage.getItem(
            "phoenix_password_reset_grant"
        );

        if (!resetGrant) {
            router.replace("/forgot-password");
            return;
        }

        // Validate password length.
        if (password.length < 8) {
            setMessage(
                "Your password must contain at least 8 characters."
            );
            return;
        }

        if (password.length > 128) {
            setMessage(
                "Your password cannot exceed 128 characters."
            );
            return;
        }

        // Confirm both passwords match.
        if (password !== confirmPassword) {
            setMessage("Your passwords do not match.");
            return;
        }

        if (isSubmitting) return;

        setIsSubmitting(true);

        try {
            const response = await apiRequest<{
                ok: boolean;
                message?: string;
            }>("/auth/otp/password-reset/complete", {
                method: "POST",
                body: JSON.stringify({
                    resetGrant,
                    newPassword: password,
                    confirmPassword,
                }),
            });

            if (!response.ok) {
                throw new Error(
                    response.message || "Password reset failed."
                );
            }

            // Remove temporary password-reset information.
            sessionStorage.removeItem(
                "phoenix_password_reset_grant"
            );

            sessionStorage.removeItem(
                "phoenix_password_reset_email"
            );

            setPassword("");
            setConfirmPassword("");

            setIsSuccess(true);
            setMessage(
                "Your password has been updated successfully. Redirecting to login..."
            );

            // Redirect after displaying the success message.
            setTimeout(() => {
                router.replace("/login");
            }, 1500);

        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : "Something went wrong. Please try again."
            );

            setIsSubmitting(false);
        }
    };

    if (isCheckingGrant) {
        return (
            <main className="phoenix-auth forgot-password-page">
                <div className="auth-background" />
            </main>
        );
    }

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
                            A fresh
                            <span> beginning.</span>
                        </h1>

                        <p>
                            You're almost back on track. Create a new
                            password to secure your Phoenix account
                            and continue your academic journey.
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
                                x="11"
                                y="27"
                                width="42"
                                height="29"
                                rx="6"
                                stroke="currentColor"
                                strokeWidth="3"
                            />

                            <path
                                d="M20 27V19C20 12.4 25.4 7 32 7C38.6 7 44 12.4 44 19V27"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                            />

                            <circle
                                cx="32"
                                cy="40"
                                r="4"
                                fill="#ffbd24"
                            />

                            <path
                                d="M32 44V48"
                                stroke="#ffbd24"
                                strokeWidth="3"
                                strokeLinecap="round"
                            />
                        </svg>
                    </div>

                    <span className="auth-eyebrow">
                        ACCOUNT SECURITY
                    </span>

                    <h2>Set a new password</h2>

                    <p className="forgot-password-description">
                        Choose a strong password you haven't used
                        before to keep your Phoenix account secure.
                    </p>

                    <form
                        className="forgot-password-form"
                        onSubmit={handleSubmit}
                    >

                        {/* NEW PASSWORD */}
                        <label htmlFor="new-password">
                            New Password
                        </label>

                        <div className="reset-password-input">
                            <input
                                id="new-password"
                                type={showPassword ? "text" : "password"}
                                name="newPassword"
                                placeholder="Enter your new password"
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                autoComplete="new-password"
                                maxLength={128}
                                required
                                disabled={isSubmitting || isSuccess}
                            />

                            <button
                                type="button"
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                                aria-label={
                                    showPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                                disabled={isSubmitting || isSuccess}
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>

                        {/* CONFIRM PASSWORD */}
                        <label htmlFor="confirm-password">
                            Confirm New Password
                        </label>

                        <div className="reset-password-input">
                            <input
                                id="confirm-password"
                                type={
                                    showConfirmPassword
                                        ? "text"
                                        : "password"
                                }
                                name="confirmPassword"
                                placeholder="Confirm your new password"
                                value={confirmPassword}
                                onChange={(event) =>
                                    setConfirmPassword(event.target.value)
                                }
                                autoComplete="new-password"
                                maxLength={128}
                                required
                                disabled={isSubmitting || isSuccess}
                            />

                            <button
                                type="button"
                                onClick={() =>
                                    setShowConfirmPassword(
                                        !showConfirmPassword
                                    )
                                }
                                aria-label={
                                    showConfirmPassword
                                        ? "Hide password"
                                        : "Show password"
                                }
                                disabled={isSubmitting || isSuccess}
                            >
                                {showConfirmPassword ? "Hide" : "Show"}
                            </button>
                        </div>

                        {/* PASSWORD REQUIREMENTS */}
                        <div className="password-requirements">
                            <span>Password requirements</span>

                            <p>At least 8 characters</p>
                            <p>Maximum 128 characters</p>
                        </div>

                        {/* FEEDBACK */}
                        {message && (
                            <p
                                className="auth-form-message"
                                role="status"
                                aria-live="polite"
                            >
                                {message}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting || isSuccess}
                        >
                            {isSuccess
                                ? "Password Updated"
                                : isSubmitting
                                    ? "Updating Password..."
                                    : "Reset Password"}

                            {!isSubmitting && !isSuccess && (
                                <span>→</span>
                            )}
                        </button>

                    </form>

                    <Link
                        href="/login"
                        className="forgot-password-back"
                    >
                        <span>←</span> Back to Login
                    </Link>

                    <p className="check-email-bottom">
                        Your account security is important to us.
                    </p>

                </section>
            </div>
        </main>
    );
}