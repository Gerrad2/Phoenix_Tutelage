'use client';

/**
 * Sign-up page.
 *
 * Asks for only what is needed to create an account: email and password.
 * The exam, subjects and date of birth are asked for later, in onboarding,
 * so the first screen stays short. Sending to the server is not connected yet.
 */

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Field, PasswordField } from '../../../components/auth/field';

type Errors = { email?: string; password?: string };

// The minimum password length. This matches the rule in the project's security specification.
const MIN_PASSWORD = 8;

function checkForm(email: string, password: string): Errors {
    const errors: Errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
        errors.email = 'Enter a valid email address.';
    }
    if (password.length < MIN_PASSWORD) {
        errors.password = `Use at least ${MIN_PASSWORD} characters.`;
    }
    return errors;
}

export default function SignupPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState<Errors>({});
    const [notice, setNotice] = useState('');

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        // Stops the page reloading, which would wipe what was typed.
        event.preventDefault();

        const found = checkForm(email, password);
        setErrors(found);
        setNotice('');

        if (Object.keys(found).length > 0) return;

        // Placeholder: nothing is created and the password is NOT sent anywhere yet.
        setNotice('Sign-up is not connected yet. Your details were checked, but nothing was sent.');
    }

    return (
        <section className="glass rounded-2xl p-6 md:p-8">
            <h1 className="text-2xl font-bold md:text-3xl">Create your free account</h1>
            <p className="mt-2 text-slate-300">Takes less than a minute. You choose your exam next.</p>

            <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
                <Field
                    id="email"
                    label="Email"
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
                    autoComplete="new-password" // tells the phone this is a new password, so it can suggest a strong one
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    error={errors.password}
                />

                <p className="text-sm text-slate-400">At least {MIN_PASSWORD} characters.</p>

                <button
                    type="submit"
                    className="min-h-12 w-full rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-500"
                >
                    Create account
                </button>

                {notice && (
                    <p role="status" className="text-sm text-slate-300">
                        {notice}
                    </p>
                )}
            </form>

            <p className="mt-8 text-center text-sm text-slate-400">
                Already have an account?{' '}
                <Link href="/login" className="font-medium text-blue-400 hover:text-blue-300">
                    Log in
                </Link>
            </p>
        </section>
    );
}