'use client';

/**
 * Log in page.
 *
 * Checks the email and password on the phone before anything else happens.
 * Sending them to the server is not connected yet. The login route is built next,
 * and this is the place it will be called.
 */

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Field, PasswordField } from '../../../components/auth/field';

// One message per box, if that box has a problem.
type Errors = { email?: string; password?: string };

// Catches obvious typos early (e.g. "bonenapier1gmail.com" with no @).
// The server checks properly later; this check is only for convenience.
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
    // What the student has typed so far.
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    // Any messages to show under the boxes.
    const [errors, setErrors] = useState<Errors>({});
    // A message shown under the button, e.g. "not connected yet".
    const [notice, setNotice] = useState('');

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        // Stops the browser reloading the page, which would wipe what was typed.
        event.preventDefault();

        const found = checkForm(email, password);
        setErrors(found);
        setNotice('');

        // If any box has a problem, stop here and show the messages.
        if (Object.keys(found).length > 0) return;

        // Placeholder: the password is NOT sent anywhere yet.
        setNotice('Sign-in is not connected yet. Your details were checked, but nothing was sent.');
    }

    return (
        // "glass": the frosted panel from globals.css.
        <section className="glass rounded-2xl p-6 md:p-8">
            <h1 className="text-2xl font-bold md:text-3xl">Welcome back</h1>
            <p className="mt-2 text-slate-300">Log in to continue your study plan.</p>

            {/* noValidate: our own messages are shown instead of the browser's pop-ups. */}
            <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
                <Field
                    id="email"
                    label="Email"
                    name="email"
                    type="email"
                    autoComplete="email"   // lets the phone suggest saved emails
                    inputMode="email"      // shows the @ key on the phone keyboard
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    error={errors.email}
                />

                <PasswordField
                    id="password"
                    label="Password"
                    name="password"
                    autoComplete="current-password" // lets the phone fill in the saved password
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    error={errors.password}
                />

                <div className="text-right">
                    <Link href="/forgot-password" className="text-sm font-medium text-blue-400 hover:text-blue-300">
                        Forgot password?
                    </Link>
                </div>

                {/* Full width and 48px tall: easy to hit with a thumb on a phone. */}
                <button
                    type="submit"
                    className="min-h-12 w-full rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-500"
                >
                    Log in
                </button>

                {/* role="status": screen readers announce this message when it appears. */}
                {notice && (
                    <p role="status" className="text-sm text-slate-300">
                        {notice}
                    </p>
                )}
            </form>

            <p className="mt-8 text-center text-sm text-slate-400">
                New here?{' '}
                <Link href="/signup" className="font-medium text-blue-400 hover:text-blue-300">
                    Create a free account
                </Link>
            </p>
        </section>
    );
}