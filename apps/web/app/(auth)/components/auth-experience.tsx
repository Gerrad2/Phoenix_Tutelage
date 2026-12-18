"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { apiRequest } from "../../../lib/api";

type AuthMode = "login" | "signup";
type AccountType = "student" | "tutor";

interface AuthExperienceProps {
    initialMode?: AuthMode;
}

export default function AuthExperience({
    initialMode = "login",
}: AuthExperienceProps) {
    const router = useRouter();

    // =========================================
    // STATE
    // =========================================

    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [accountType, setAccountType] = useState<AccountType>("student");

    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formMessage, setFormMessage] = useState("");
    const [messageType, setMessageType] = useState<
        "error" | "success" | ""
    >("");

    const [dateOfBirth, setDateOfBirth] = useState("");
    const [calendarOpen, setCalendarOpen] = useState(false);
    const [calendarMonth, setCalendarMonth] = useState(() => new Date());

    const calendarRef = useRef<HTMLDivElement>(null);

    const isLogin = mode === "login";

    // =========================================
    // FORM SUBMISSION
    // =========================================

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) return;

        setFormMessage("");
        setMessageType("");

        const form = event.currentTarget;
        const formData = new FormData(form);

        const email = String(formData.get("email") || "").trim();
        const password = String(formData.get("password") || "");

        // =====================================
        // LOGIN
        // =====================================

        if (isLogin) {
            const rememberMe = formData.get("remember") === "on";

            if (!email || !password) {
                setFormMessage("Please enter your email and password.");
                setMessageType("error");
                return;
            }

            try {
                setIsSubmitting(true);

                await apiRequest<{
                    ok: boolean;
                    message: string;
                    expiresAt: string;
                }>("/auth/login", {
                    method: "POST",
                    body: JSON.stringify({
                        email,
                        password,
                        rememberMe,
                    }),
                });

                router.push("/dashboard");
                router.refresh();
                return;

            } catch (error) {
                const message =
                    error instanceof Error
                        ? error.message
                        : "Unable to sign in. Please try again.";

                if (
                    message.toLowerCase().includes("verify your email")
                ) {
                    router.push(
                        `/check-email?email=${encodeURIComponent(email)}`
                    );
                    return;
                }

                setFormMessage(message);
                setMessageType("error");

            } finally {
                setIsSubmitting(false);
            }

            return;
        }

        // =====================================
        // SIGNUP
        // =====================================

        const fullName = String(
            formData.get("fullName") || ""
        ).trim();

        const confirmPassword = String(
            formData.get("confirmPassword") || ""
        );

        const termsAccepted = formData.get("terms") === "on";

        if (
            !fullName ||
            !email ||
            !password ||
            !confirmPassword
        ) {
            setFormMessage("Please complete all required fields.");
            setMessageType("error");
            return;
        }

        if (!dateOfBirth) {
            setFormMessage("Please select your date of birth.");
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

            await apiRequest<{
                ok: boolean;
                message: string;
            }>("/auth/signup", {
                method: "POST",
                body: JSON.stringify({
                    fullName,
                    email,
                    password,
                    accountType,
                    dateOfBirth,
                }),
            });

            router.push(
                `/check-email?email=${encodeURIComponent(email)}`
            );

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

    // =========================================
    // CALENDAR
    // =========================================

    const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ];

    const firstDay = new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth(),
        1
    ).getDay();

    const daysInMonth = new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() + 1,
        0
    ).getDate();

    function changeMonth(direction: number) {
        setCalendarMonth((current) =>
            new Date(
                current.getFullYear(),
                current.getMonth() + direction,
                1
            )
        );
    }

    function selectDate(day: number) {
        const year = calendarMonth.getFullYear();

        const month = String(
            calendarMonth.getMonth() + 1
        ).padStart(2, "0");

        const date = String(day).padStart(2, "0");

        setDateOfBirth(`${year}-${month}-${date}`);
        setCalendarOpen(false);
    }

    // =========================================
    // CALENDAR INTERACTIONS
    // =========================================

    useEffect(() => {
        if (!calendarOpen) return;

        function handleOutsideClick(event: PointerEvent) {
            if (
                calendarRef.current &&
                !calendarRef.current.contains(event.target as Node)
            ) {
                setCalendarOpen(false);
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setCalendarOpen(false);
            }
        }

        document.addEventListener(
            "pointerdown",
            handleOutsideClick
        );

        document.addEventListener(
            "keydown",
            handleEscape
        );

        return () => {
            document.removeEventListener(
                "pointerdown",
                handleOutsideClick
            );

            document.removeEventListener(
                "keydown",
                handleEscape
            );
        };
    }, [calendarOpen]);

    // =========================================
    // FORMATTED DATE
    // =========================================

    const formattedDate = dateOfBirth
        ? new Date(
            `${dateOfBirth}T00:00:00`
        ).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
        })
        : "";

    // =========================================
    // SWITCH LOGIN / SIGNUP
    // =========================================

    function switchMode() {
        setMode(isLogin ? "signup" : "login");

        setShowPassword(false);
        setFormMessage("");
        setMessageType("");
        setCalendarOpen(false);
    }

    // =========================================
    // RENDER
    // =========================================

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

                        {/* HEADING */}
                        <header className="auth-heading">

                            <span className="auth-eyebrow">
                                {isLogin
                                    ? "WELCOME BACK"
                                    : "BEGIN YOUR JOURNEY"}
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

                        {/* FORM */}
                        <form
                            className="auth-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >

                            {/* ACCOUNT TYPE */}
                            {!isLogin && (
                                <>
                                    <div className="auth-account-type">

                                        <label>
                                            I want to join as
                                        </label>

                                        <div className="auth-role-options">

                                            <button
                                                type="button"
                                                className={
                                                    accountType === "student"
                                                        ? "active"
                                                        : ""
                                                }
                                                onClick={() =>
                                                    setAccountType("student")
                                                }
                                                aria-pressed={
                                                    accountType === "student"
                                                }
                                            >
                                                Student
                                            </button>

                                            <button
                                                type="button"
                                                className={
                                                    accountType === "tutor"
                                                        ? "active"
                                                        : ""
                                                }
                                                onClick={() =>
                                                    setAccountType("tutor")
                                                }
                                                aria-pressed={
                                                    accountType === "tutor"
                                                }
                                            >
                                                Tutor
                                            </button>

                                        </div>
                                    </div>

                                    {/* FULL NAME */}
                                    <div className="auth-field">

                                        <label htmlFor="fullName">
                                            Full name
                                        </label>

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

                            {/* DATE OF BIRTH */}
                            {!isLogin && (
                                <div
                                    className="auth-field auth-date-field"
                                    ref={calendarRef}
                                >

                                    <label htmlFor="dateOfBirth">
                                        Date of birth
                                    </label>

                                    <input
                                        type="hidden"
                                        name="dateOfBirth"
                                        value={dateOfBirth}
                                    />

                                    <button
                                        type="button"
                                        id="dateOfBirth"
                                        className={`auth-date-trigger ${dateOfBirth ? "selected" : ""
                                            }`}
                                        onClick={() =>
                                            setCalendarOpen(!calendarOpen)
                                        }
                                        aria-expanded={calendarOpen}
                                        aria-haspopup="dialog"
                                    >
                                        <span>
                                            {formattedDate ||
                                                "Select your date of birth"}
                                        </span>

                                        <span aria-hidden="true">
                                            ▦
                                        </span>
                                    </button>

                                    {/* CALENDAR */}
                                    {calendarOpen && (
                                        <div
                                            className="auth-calendar"
                                            role="dialog"
                                            aria-label="Choose date of birth"
                                        >

                                            <div className="auth-calendar-header">

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        changeMonth(-1)
                                                    }
                                                    aria-label="Previous month"
                                                >
                                                    ‹
                                                </button>

                                                <div className="auth-calendar-selectors">

                                                    <select
                                                        value={calendarMonth.getMonth()}
                                                        aria-label="Select month"
                                                        onChange={(event) => {
                                                            setCalendarMonth(
                                                                new Date(
                                                                    calendarMonth.getFullYear(),
                                                                    Number(event.target.value),
                                                                    1
                                                                )
                                                            );
                                                        }}
                                                    >
                                                        {monthNames.map(
                                                            (month, index) => (
                                                                <option
                                                                    key={month}
                                                                    value={index}
                                                                    disabled={
                                                                        calendarMonth.getFullYear() ===
                                                                        new Date().getFullYear() &&
                                                                        index >
                                                                        new Date().getMonth()
                                                                    }
                                                                >
                                                                    {month}
                                                                </option>
                                                            )
                                                        )}
                                                    </select>

                                                    <select
                                                        value={calendarMonth.getFullYear()}
                                                        aria-label="Select year"
                                                        onChange={(event) => {
                                                            const year = Number(
                                                                event.target.value
                                                            );

                                                            const currentDate =
                                                                new Date();

                                                            const month =
                                                                year === currentDate.getFullYear()
                                                                    ? Math.min(
                                                                        calendarMonth.getMonth(),
                                                                        currentDate.getMonth()
                                                                    )
                                                                    : calendarMonth.getMonth();

                                                            setCalendarMonth(
                                                                new Date(
                                                                    year,
                                                                    month,
                                                                    1
                                                                )
                                                            );
                                                        }}
                                                    >
                                                        {Array.from(
                                                            {
                                                                length:
                                                                    new Date().getFullYear() -
                                                                    1900 +
                                                                    1,
                                                            },
                                                            (_, index) =>
                                                                new Date().getFullYear() -
                                                                index
                                                        ).map((year) => (
                                                            <option
                                                                key={year}
                                                                value={year}
                                                            >
                                                                {year}
                                                            </option>
                                                        ))}
                                                    </select>

                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        changeMonth(1)
                                                    }
                                                    disabled={
                                                        calendarMonth.getFullYear() ===
                                                        new Date().getFullYear() &&
                                                        calendarMonth.getMonth() ===
                                                        new Date().getMonth()
                                                    }
                                                    aria-label="Next month"
                                                >
                                                    ›
                                                </button>

                                            </div>

                                            {/* WEEKDAYS */}
                                            <div className="auth-calendar-grid">

                                                {[
                                                    "Sun",
                                                    "Mon",
                                                    "Tue",
                                                    "Wed",
                                                    "Thu",
                                                    "Fri",
                                                    "Sat",
                                                ].map((day) => (
                                                    <span
                                                        key={day}
                                                        className="auth-calendar-weekday"
                                                    >
                                                        {day}
                                                    </span>
                                                ))}

                                                {/* EMPTY DAYS */}
                                                {Array.from({
                                                    length: firstDay,
                                                }).map((_, index) => (
                                                    <span
                                                        key={`empty-${index}`}
                                                    />
                                                ))}

                                                {/* MONTH DAYS */}
                                                {Array.from(
                                                    {
                                                        length: daysInMonth,
                                                    },
                                                    (_, index) => {
                                                        const day = index + 1;

                                                        const year =
                                                            calendarMonth.getFullYear();

                                                        const month = String(
                                                            calendarMonth.getMonth() + 1
                                                        ).padStart(2, "0");

                                                        const date = String(
                                                            day
                                                        ).padStart(2, "0");

                                                        const value =
                                                            `${year}-${month}-${date}`;

                                                        const isFuture =
                                                            new Date(
                                                                year,
                                                                calendarMonth.getMonth(),
                                                                day
                                                            ) > new Date();

                                                        return (
                                                            <button
                                                                key={day}
                                                                type="button"
                                                                disabled={isFuture}
                                                                className={
                                                                    dateOfBirth === value
                                                                        ? "active"
                                                                        : ""
                                                                }
                                                                onClick={() =>
                                                                    selectDate(day)
                                                                }
                                                            >
                                                                {day}
                                                            </button>
                                                        );
                                                    }
                                                )}

                                            </div>

                                        </div>
                                    )}

                                </div>
                            )}

                            {/* EMAIL */}
                            <div className="auth-field">

                                <label htmlFor="email">
                                    Email address
                                </label>

                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="Enter your email address"
                                    autoComplete="email"
                                />

                            </div>

                            {/* PASSWORD */}
                            <div className="auth-field">

                                <label htmlFor="password">
                                    Password
                                </label>

                                <div className="auth-password">

                                    <input
                                        id="password"
                                        name="password"
                                        type={
                                            showPassword
                                                ? "text"
                                                : "password"
                                        }
                                        placeholder="Enter your password"
                                        autoComplete={
                                            isLogin
                                                ? "current-password"
                                                : "new-password"
                                        }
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
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>

                                </div>

                            </div>

                            {/* CONFIRM PASSWORD */}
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

                            {/* LOGIN OPTIONS */}
                            {isLogin && (
                                <div className="auth-options">

                                    <label>
                                        <input
                                            type="checkbox"
                                            name="remember"
                                        />

                                        <span>Remember me</span>
                                    </label>

                                    <a href="/forgot-password">
                                        Forgot password?
                                    </a>

                                </div>
                            )}

                            {/* TERMS */}
                            {!isLogin && (
                                <label className="auth-terms">

                                    <input
                                        type="checkbox"
                                        name="terms"
                                    />

                                    <span>
                                        I agree to the applicable terms and conditions.
                                    </span>

                                </label>
                            )}

                            {/* FORM MESSAGE */}
                            {formMessage && (
                                <div
                                    className={`auth-message ${messageType}`}
                                    role="alert"
                                >
                                    {formMessage}
                                </div>
                            )}

                            {/* SUBMIT BUTTON */}
                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={isSubmitting}
                            >

                                <span>
                                    {isSubmitting
                                        ? isLogin
                                            ? "Signing in..."
                                            : "Creating account..."
                                        : isLogin
                                            ? "Sign in"
                                            : "Create account"}
                                </span>

                                <span aria-hidden="true">
                                    →
                                </span>

                            </button>

                        </form>

                        {/* SWITCH MODE */}
                        <div className="auth-switch">

                            <span>
                                {isLogin
                                    ? "Don't have an account?"
                                    : "Already have an account?"}
                            </span>

                            <button
                                type="button"
                                onClick={switchMode}
                            >
                                {isLogin
                                    ? "Create an account"
                                    : "Sign in"}
                            </button>

                        </div>

                        {/* FORM FOOTER */}
                        <footer className="auth-footer">

                            <span>PHOENIX TUTELAGE</span>

                            <span>LEARN. PRACTISE. ACHIEVE.</span>

                        </footer>

                    </div>

                </section>

                {/* DIVIDER */}
                <div
                    className="auth-divider"
                    aria-hidden="true"
                >
                    <svg
                        viewBox="0 0 100 900"
                        preserveAspectRatio="none"
                    >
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