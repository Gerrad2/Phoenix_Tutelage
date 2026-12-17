"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");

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
                            Your journey
                            <span> isn't over.</span>
                        </h1>

                        <p>
                            Your academic goals are still within reach.
                            Let's help you regain access to your Phoenix
                            account and get back to learning.
                        </p>
                    </div>

                    <div className="check-email-footer">
                        LEARN. PRACTISE. ACHIEVE.
                    </div>

                </section>

                {/* RIGHT SECTION */}
                <section className="check-email-panel forgot-password-panel">

                    <div className="forgot-password-icon">
                        <svg viewBox="0 0 64 64" fill="none"
                            aria-hidden="true">
                            <rect
                                x="11" y="27" width="42" height="29"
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
                                cx="32" cy="40" r="4"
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
                        ACCOUNT RECOVERY
                    </span>

                    <h2>Forgot your password?</h2>

                    <p className="forgot-password-description">
                        It happens. Enter the email address associated
                        with your Phoenix account and we'll help you
                        reset your password.
                    </p>

                    <form className="forgot-password-form">
                        <label htmlFor="recovery-email">
                            Email Address
                        </label>

                        <input
                            id="recovery-email"
                            type="email"
                            name="email"
                            placeholder="Enter your email address"
                            value={email}
                            onChange={(event) =>
                                setEmail(event.target.value)
                            }
                            autoComplete="email"
                            required
                        />

                        <button type="submit">
                            Send Reset Link <span>→</span>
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