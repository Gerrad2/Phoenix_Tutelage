'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';

import { Field, PasswordField } from '../../components/auth/field';
import AuthBrandPanel from '../components/auth-brand-panel';

type Errors = {
    email?: string;
    password?: string;
};

function checkForm(email: string, password: string): Errors {
    const errors: Errors = {};

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
        errors.email = 'Enter a valid email address.';
    }

    if (password.length === 0) {
        errors.password = 'Enter your password.';
    }

    return errors;
}

export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const [errors, setErrors] = useState<Errors>({});
    const [notice, setNotice] = useState('');

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const found = checkForm(email, password);

        setErrors(found);
        setNotice('');

        if (Object.keys(found).length > 0) return;

        setNotice(
            'Sign-in is not connected yet. Your details were checked, but nothing was sent.'
        );
    }

    return (
        <div className="auth-login-layout">

            {/* LEFT: PHOENIX BRAND PANEL */}
            <AuthBrandPanel />

            {/* RIGHT: LOGIN FORM */}
            <section className="auth-login-panel">

                <div className="auth-login-content">

                    {/* MOBILE BRAND */}
                    <div className="auth-mobile-brand">
                        <span>Phoenix Tutelage</span>
                    </div>

                    {/* HEADING */}
                    <div className="auth-login-heading">
                        <span className="auth-login-eyebrow">
                            YOUR JOURNEY CONTINUES
                        </span>

                        <h1>Welcome back.</h1>

                        <p>
                            Sign in to continue your learning journey
                            and stay on track with your goals.
                        </p>
                    </div>

                    {/* LOGIN FORM */}
                    <form
                        onSubmit={onSubmit}
                        noValidate
                        className="auth-login-form"
                    >

                        <Field
                            id="email"
                            label="Email address"
                            name="email"
                            type="email"
                            autoComplete="email"
                            inputMode="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            error={errors.email}
                        />

                        <PasswordField
                            id="password"
                            label="Password"
                            name="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            error={errors.password}
                        />

                        <div className="auth-login-options">
                            <label className="auth-remember">
                                <input
                                    type="checkbox"
                                    name="remember"
                                />
                                <span>Remember me</span>
                            </label>

                            <Link href="/forgot-password">
                                Forgot password?
                            </Link>
                        </div>

                        <button
                            type="submit"
                            className="auth-login-button"
                        >
                            Sign in
                            <span aria-hidden="true">→</span>
                        </button>

                        {notice && (
                            <p
                                role="status"
                                className="auth-login-notice"
                            >
                                {notice}
                            </p>
                        )}

                    </form>

                    {/* SIGNUP LINK */}
                    <div className="auth-login-signup">
                        <span>Don't have an account?</span>

                        <Link href="/signup">
                            Create an account
                        </Link>
                    </div>

                    {/* FOOTER */}
                    <div className="auth-login-footer">
                        <span>PHOENIX TUTELAGE</span>
                        <span>LEARN. PRACTISE. ACHIEVE.</span>
                    </div>

                </div>

            </section>

        </div>
    );
}