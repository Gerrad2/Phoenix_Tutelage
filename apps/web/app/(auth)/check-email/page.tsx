"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

export default function CheckEmailPage() {
    const [email, setEmail] = useState("");

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        setEmail(params.get("email") || "");
    }, []);

    return (
        <main className="phoenix-auth check-email-page">

            <div className="auth-background" />

            <div className="check-email-shell">

                {/* LEFT — WELCOME MESSAGE */}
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
                            ONE FINAL STEP
                        </span>

                        <h1>
                            Your journey
                            <span> starts here.</span>
                        </h1>

                        <p>
                            You're one step closer to a smarter learning
                            experience. Before you enter Phoenix, we need
                            to confirm that your email address belongs to you.
                        </p>
                    </div>

                    <div className="check-email-footer">
                        LEARN. PRACTISE. ACHIEVE.
                    </div>

                </section>

                {/* RIGHT — CHECK YOUR EMAIL */}
                <section className="check-email-panel">

                    <div className="check-email-icon">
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
                                d="M9 18L32 36L55 18"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />

                            <circle
                                cx="49"
                                cy="13"
                                r="8"
                                fill="#ffbd24"
                                stroke="#061b49"
                                strokeWidth="2"
                            />

                            <path
                                d="M46 13L48.2 15.2L52 11"
                                stroke="#061b49"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </div>

                    <span className="auth-eyebrow">
                        EMAIL CONFIRMATION
                    </span>

                    <h2>Check your inbox.</h2>

                    <p className="check-email-description">
                        We've sent a verification link to:
                    </p>

                    <div className="check-email-address">
                        {email || "Your registered email address"}
                    </div>

                    <p className="check-email-instructions">
                        Open the email from Phoenix Tutelage and click
                        the verification link to activate your account.
                    </p>

                    <div className="check-email-notice">
                        <span aria-hidden="true">ⓘ</span>

                        <p>
                            Can't find the email? Check your spam or junk
                            folder. The verification link expires after
                            5 minutes.
                        </p>
                    </div>

                    <Link
                        href="/login"
                        className="check-email-login"
                    >
                        Return to Login <span>→</span>
                    </Link>

                    <p className="check-email-bottom">
                        Already verified your email? You can sign in.
                    </p>

                </section>

            </div>
        </main>
    );
}