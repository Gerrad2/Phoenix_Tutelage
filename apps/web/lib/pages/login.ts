/**
 * Login page logic
 *
 * Plain functions and types. No screen code, no database calls.
 * The real sign-in request is passed in as "send", so this file can be tested
 * without a server. The login route will be written separately and plugged in here.
 */

import { checkEmail, checkLoginPassword, hasErrors, type FormErrors, type LoginInput } from '../validation';
import type { AuthEvent } from '../auth/state';

/* ---------------------------------------------------------------------------
 * FIELDS AND COPY
 * ------------------------------------------------------------------------- */

// The boxes on the form, in the order they appear.
export const LOGIN_FIELDS = ['email', 'password'] as const;
export type LoginField = (typeof LOGIN_FIELDS)[number];

// The words shown on the page. Kept here so the wording is decided in one place.
export const LOGIN_COPY = {
    title: 'Welcome back',
    subtitle: 'Log in to continue your study plan.',
    submit: 'Log in',
    forgotPassword: { label: 'Forgot password?', href: '/forgot-password' },
    newHere: { label: 'Create a free account', href: '/signup' },
} as const;

/* ---------------------------------------------------------------------------
 * SERVER RESULTS
 * What the server can say back. Each reason has one message, below.
 * ------------------------------------------------------------------------- */

// The reasons a sign-in can fail. The names describe the situation, not the database.
export type LoginFailure =
    | 'invalid-credentials' // wrong email or password, or no such account
    | 'needs-verification'  // account exists but the email is not confirmed yet
    | 'account-restricted'  // suspended or locked by an administrator
    | 'rate-limited'        // too many attempts in a short time
    | 'network'             // the request never reached the server
    | 'unknown';            // anything else

// What the server returns: either success, or a reason for failure.
export type LoginResult = { ok: true } | { ok: false; reason: LoginFailure };

// The message shown under the form for each reason.
// "invalid-credentials" is deliberately vague: it does not reveal whether the email exists.
const FAILURE_MESSAGES: Record<LoginFailure, string> = {
    'invalid-credentials': 'That email and password do not match. Check them and try again.',
    'needs-verification': 'Confirm your email first. We sent you a link when you signed up.',
    'account-restricted': 'This account is restricted. Contact support for help.',
    'rate-limited': 'Too many attempts. Wait a few minutes, then try again.',
    network: 'No connection. Check your internet and try again.',
    unknown: 'Something went wrong. Try again in a moment.',
};

export function failureMessage(reason: LoginFailure): string {
    return FAILURE_MESSAGES[reason];
}

/* ---------------------------------------------------------------------------
 * CHECKS BEFORE SENDING
 * ------------------------------------------------------------------------- */

/**
 * Checks the form before anything leaves the browser.
 * Returns one message per box that has a problem. Empty means ready to send.
 */
export function checkLoginForm(input: LoginInput): FormErrors<LoginField> {
    const errors: FormErrors<LoginField> = {};

    const emailError = checkEmail(input.email);
    if (emailError) errors.email = emailError;

    const passwordError = checkLoginPassword(input.password);
    if (passwordError) errors.password = passwordError;

    return errors;
}

/* ---------------------------------------------------------------------------
 * THE SUBMIT FLOW
 * ------------------------------------------------------------------------- */

// The function that actually sends the sign-in request. The page passes this in.
export type SendLogin = (input: LoginInput) => Promise<LoginResult>;

/**
 * Runs one submit from start to finish and returns the events the form should react to, in order.
 *
 * 1. Check the form. If it fails, return the field messages and stop. Nothing is sent.
 * 2. Mark the form as busy, so the button cannot be pressed twice.
 * 3. Send the details.
 * 4. Turn the server's answer into success or a failure message.
 */
export async function runLogin(input: LoginInput, send: SendLogin): Promise<AuthEvent<LoginField>[]> {
    const errors = checkLoginForm(input);
    if (hasErrors(errors)) {
        return [{ type: 'validation-failed', errors }];
    }

    const events: AuthEvent<LoginField>[] = [{ type: 'request-started' }];

    let result: LoginResult;
    try {
        result = await send(input);
    } catch {
        // The request threw, so the server never answered. Treat it as a network problem.
        result = { ok: false, reason: 'network' };
    }

    if (result.ok) {
        events.push({ type: 'request-succeeded' });
    } else {
        events.push({ type: 'request-failed', message: failureMessage(result.reason) });
    }

    return events;
}

/**
 * After a failed sign-in, which boxes should keep their text?
 *
 * A wrong password clears the password box, so the student retypes it.
 * The email stays, so they do not have to type it again.
 * Other failures keep what was typed.
 */
export function fieldsAfterFailure(input: LoginInput, reason: LoginFailure): LoginInput {
    if (reason === 'invalid-credentials') {
        return { email: input.email, password: '' };
    }
    return input;
}

/* ---------------------------------------------------------------------------
 * WHERE TO GO AFTER
 * ------------------------------------------------------------------------- */

// Where a student goes after signing in when no other place was asked for.
export const DEFAULT_AFTER_LOGIN = '/learn';

/**
 * Makes sure a "next" address is safe to redirect to.
 *
 * The address can come from the web address bar, so anyone can put anything in it.
 * Only a path inside this site is allowed. Anything that could send the student
 * to another website is ignored, and the default is used instead.
 */
export function safeNextPath(raw: string | string[] | undefined): string {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value) return DEFAULT_AFTER_LOGIN;

    // Must start with a single slash. "//evil.com" starts with two, so it is refused.
    // A backslash is refused too, because some browsers treat it like a slash.
    const isInternal = value.startsWith('/') && !value.startsWith('//') && !value.includes('\\');
    return isInternal ? value : DEFAULT_AFTER_LOGIN;
}

/**
 * A student who is already signed in does not need this page.
 * Returns where to send them, or null if they should stay and see the form.
 */
export function redirectIfSignedIn(signedIn: boolean, next: string | string[] | undefined): string | null {
    return signedIn ? safeNextPath(next) : null;
}