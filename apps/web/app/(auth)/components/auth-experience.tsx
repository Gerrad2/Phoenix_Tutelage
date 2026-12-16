"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { apiRequest } from "../../../lib/api";

type AuthMode = "login" | "signup";
type AccountType = "student" | "tutor";

interface AuthExperienceProps {
    initialMode?: AuthMode;
}

export default function AuthExperience({
    initialMode = "login",
}: AuthExperienceProps) {
    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [accountType, setAccountType] = useState<AccountType>("student");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formMessage, setFormMessage] = useState("");
    const [messageType, setMessageType] = useState<"error" | "success" | "">("");

    const isLogin = mode === "login";

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setFormMessage("");
        setMessageType("");

        if (isLogin) {
            setFormMessage("Login functionality is not connected yet.");
            setMessageType("error");
            return;
        }
        const form = event.currentTarget;

        const formData = new FormData(form);

        const fullName = String(formData.get("fullName") || "").trim();
        const email = String(formData.get("email") || "").trim();
        const password = String(formData.get("password") || "");
        const confirmPassword = String(formData.get("confirmPassword") || "");
        const termsAccepted = formData.get("terms") === "on";

        if (!fullName || !email || !password || !confirmPassword) {
            setFormMessage("Please complete all required fields.");
            setMessageType("error");
            return;
        }

        if (password !== confirmPassword) {
            setFormMessage("Your passwords do not match.");
            setMessageType("error");
            return;
        }

        if (!termsAccepted) {
            setFormMessage("Please accept the terms and conditions.");
            setMessageType("error");
            return;
        }

        try {
            setIsSubmitting(true);

            const result = await apiRequest<{
                ok: boolean;
                message: string;
            }>("/auth/signup", {
                method: "POST",
                body: JSON.stringify({
                    fullName,
                    email,
                    password,
                    accountType,
                }),
            });

            setFormMessage(result.message);
            setMessageType("success");

            form.reset();

        } catch (error) {
            setFormMessage(
                error instanceof Error
                    ? error.message
                    : "Registration failed. Please try again."
            );
            setMessageType("error");

        } finally {
            setIsSubmitting(false);
        }
    }

    function switchMode() {
        setMode(isLogin ? "signup" : "login");
        setShowPassword(false);
    }

    return (
        <main className="phoenix-auth">

            {/* FULL PAGE BACKGROUND */}
            <div className="auth-background" />

            {/* MAIN GLASS EXPERIENCE */}
            <div className="auth-shell">

                {/* LEFT: AUTHENTICATION */}
                <section className="auth-form-panel">

                    <div className="auth-mobile-logo">
                        <Image
                            src="/images/phoenix-logo.png"
                            alt="Phoenix Tutelage"
                            width={48}
                            height={48}
                            priority
                        />
                        <span>Phoenix Tutelage</span>
                    </div>

                    <div className="auth-form-content">

                        <header className="auth-heading">
                            <span className="auth-eyebrow">
                                {isLogin ? "WELCOME BACK" : "BEGIN YOUR JOURNEY"}
                            </span>

                            <h1>
                                {isLogin
                                    ? "Welcome back."
                                    : "Create your account."}
                            </h1>

                            <p>
                                {isLogin
                                    ? "Sign in to continue learning, practising and achieving your academic goals."
                                    : "Join Phoenix and take the next step towards achieving your academic goals."}
                            </p>
                        </header>

                        <form
                            className="auth-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >

                            {!isLogin && (
                                <>
                                    <div className="auth-account-type">
                                        <label>I want to join as</label>

                                        <div className="auth-role-options">
                                            <button
                                                type="button"
                                                className={accountType === "student" ? "active" : ""}
                                                onClick={() => setAccountType("student")}
                                                aria-pressed={accountType === "student"}
                                            >
                                                Student
                                            </button>

                                            <button
                                                type="button"
                                                className={accountType === "tutor" ? "active" : ""}
                                                onClick={() => setAccountType("tutor")}
                                                aria-pressed={accountType === "tutor"}
                                            >
                                                Tutor
                                            </button>
                                        </div>
                                    </div>

                                    <div className="auth-field">
                                        <label htmlFor="fullName">Full name</label>
                                        <input
                                            id="fullName"
                                            name="fullName"
                                            type="text"
                                            placeholder="Enter your full name"
                                            autoComplete="name"
                                        />
                                    </div>
                                </>
                            )}

                            <div className="auth-field">
                                <label htmlFor="email">Email address</label>
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="Enter your email address"
                                    autoComplete="email"
                                />
                            </div>

                            <div className="auth-field">
                                <label htmlFor="password">Password</label>

                                <div className="auth-password">
                                    <input
                                        id="password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        autoComplete={
                                            isLogin
                                                ? "current-password"
                                                : "new-password"
                                        }
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>
                                </div>
                            </div>

                            {!isLogin && (
                                <div className="auth-field">
                                    <label htmlFor="confirmPassword">
                                        Confirm password
                                    </label>

                                    <input
                                        id="confirmPassword"
                                        name="confirmPassword"
                                        type="password"
                                        placeholder="Confirm your password"
                                        autoComplete="new-password"
                                    />
                                </div>
                            )}

                            {isLogin && (
                                <div className="auth-options">
                                    <label>
                                        <input type="checkbox" name="remember" />
                                        <span>Remember me</span>
                                    </label>

                                    <a href="/forgot-password">
                                        Forgot password?
                                    </a>
                                </div>
                            )}

                            {!isLogin && (
                                <label className="auth-terms">
                                    <input type="checkbox" name="terms" />
                                    <span>
                                        I agree to the applicable terms and conditions.
                                    </span>
                                </label>
                            )}

                            {formMessage && (
                                <div
                                    className={`auth-message ${messageType}`}
                                    role="alert"
                                >
                                    {formMessage}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={isSubmitting}
                            >
                                <span>
                                    {isSubmitting
                                        ? "Creating account..."
                                        : isLogin
                                            ? "Sign in"
                                            : "Create account"}
                                </span>

                                <span aria-hidden="true">→</span>
                            </button>

                        </form>

                        <div className="auth-switch">
                            <span>
                                {isLogin
                                    ? "Don't have an account?"
                                    : "Already have an account?"}
                            </span>

                            <button type="button" onClick={switchMode}>
                                {isLogin ? "Create an account" : "Sign in"}
                            </button>
                        </div>

                        <footer className="auth-footer">
                            <span>PHOENIX TUTELAGE</span>
                            <span>LEARN. PRACTISE. ACHIEVE.</span>
                        </footer>

                    </div>
                </section>

                {/* DIVIDER */}
                <div className="auth-divider" aria-hidden="true">
                    <svg viewBox="0 0 100 900" preserveAspectRatio="none">
                        <path d="M50 0 C5 180 95 300 50 450 C5 600 95 720 50 900" />
                    </svg>
                </div>

                {/* RIGHT: BRANDING */}
                <section className="auth-brand-panel">

                    <div className="auth-brand-top">
                        <Image
                            src="/images/phoenix-logo.png"
                            alt="Phoenix Tutelage"
                            width={58}
                            height={58}
                            priority
                        />

                        <span>Phoenix Tutelage</span>
                    </div>

                    <div className="auth-brand-message">
                        <span className="auth-brand-eyebrow">
                            YOUR JOURNEY. YOUR FUTURE.
                        </span>

                        <h2>
                            Unlock your
                            <span> full potential.</span>
                        </h2>

                        <p>
                            Your ambitions deserve more than ordinary learning.
                            Discover a smarter way to learn, practise and prepare
                            for your future.
                        </p>
                    </div>

                    <footer className="auth-brand-footer">
                        <span>BUILT FOR AMBITION.</span>
                        <span>POWERED BY LEARNING.</span>
                    </footer>

                </section>

            </div>
        </main>
    );
}