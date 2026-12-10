/**
 * Sign-up page logic
 *
 * Plain functions and types. No screen code, no database calls.
 * The real account request is passed in as "send", so this file can be tested
 * without a server. The sign-up route is written separately and plugged in here.
 */

import { checkEmail, checkNewPassword, hasErrors, type FormErrors, type SignupInput } from '../validation';
import type { AuthEvent } from '../auth/state';
import { parseExam, type ExamId } from '../exams';

/* ---------------------------------------------------------------------------
 * FIELDS AND COPY
 * ------------------------------------------------------------------------- */

// The boxes on the form, in the order they appear.
export const SIGNUP_FIELDS = ['email', 'password'] as const;
export type SignupField = (typeof SIGNUP_FIELDS)[number];

// The words shown on the page, decided in one place.
export const SIGNUP_COPY = {
    title: 'Create your free account',
    subtitle: 'Takes less than a minute. You choose your exam next.',
    submit: 'Create account',
    passwordHint: 'At least 8 characters.',
    haveAccount: { label: 'Log in', href: '/login' },
} as const;

/* ---------------------------------------------------------------------------
 * SERVER RESULTS
 * ------------------------------------------------------------------------- */

// The reasons an account cannot be created right now.
export type SignupFailure =
    | 'password-rejected' // the server refused the password (for example, one that is too common)
    | 'rate-limited'      // too many sign-up attempts from this connection
    | 'network'           // the request never reached the server
    | 'unknown';          // anything else

// What the server returns.
// "ok: true" means the request was accepted. It does NOT mean a new account was made,
// because the server answers the same way for a new email and an email already in use.
// That stops people from finding out which emails have accounts.
export type SignupResult = { ok: true } | { ok: false; reason: SignupFailure };

// The message shown under the form for each reason.
const FAILURE_MESSAGES: Record<SignupFailure, string> = {
    'password-rejected': 'That password is too easy to guess. Choose a different one.',
    'rate-limited': 'Too many attempts. Wait a few minutes, then try again.',
    network: 'No connection. Check your internet and try again.',
    unknown: 'Something went wrong. Try again in a moment.',
};

export function signupFailureMessage(reason: SignupFailure): string {
    return FAILURE_MESSAGES[reason];
}

/* ---------------------------------------------------------------------------
 * CHECKS BEFORE SENDING
 * ------------------------------------------------------------------------- */

/**
 * Checks the form before anything leaves the browser.
 * Uses the stricter password rule, because a new password is being chosen here.
 */
export function checkSignupForm(input: SignupInput): FormErrors<SignupField> {
    const errors: FormErrors<SignupField> = {};

    const emailError = checkEmail(input.email);
    if (emailError) errors.email = emailError;

    const passwordError = checkNewPassword(input.password);
    if (passwordError) errors.password = passwordError;

    return errors;
}

/* ---------------------------------------------------------------------------
 * THE SUBMIT FLOW
 * ------------------------------------------------------------------------- */

// The function that sends the sign-up request. The page passes this in.
export type SendSignup = (input: SignupInput) => Promise<SignupResult>;

/**
 * Runs one submit from start to finish and returns the events the form should react to.
 *
 * 1. Check the form. If it fails, return the field messages and stop. Nothing is sent.
 * 2. Mark the form as busy, so the button cannot be pressed twice.
 * 3. Send the details.
 * 4. Turn the server's answer into success or a failure message.
 */
export async function runSignup(input: SignupInput, send: SendSignup): Promise<AuthEvent<SignupField>[]> {
    const errors = checkSignupForm(input);
    if (hasErrors(errors)) {
        return [{ type: 'validation-failed', errors }];
    }

    const events: AuthEvent<SignupField>[] = [{ type: 'request-started' }];

    let result: SignupResult;
    try {
        result = await send(input);
    } catch {
        // The request threw, so the server never answered. Treat it as a network problem.
        result = { ok: false, reason: 'network' };
    }

    if (result.ok) {
        events.push({ type: 'request-succeeded' });
    } else {
        events.push({ type: 'request-failed', message: signupFailureMessage(result.reason) });
    }

    return events;
}

/**
 * After a failed sign-up, which boxes keep their text?
 *
 * A rejected password is cleared, so the student chooses a new one.
 * The email is kept, so they do not have to type it again.
 * Other failures keep what was typed.
 */
export function fieldsAfterFailure(input: SignupInput, reason: SignupFailure): SignupInput {
    if (reason === 'password-rejected') {
        return { email: input.email, password: '' };
    }
    return input;
}

/* ---------------------------------------------------------------------------
 * WHERE TO GO AFTER
 * ------------------------------------------------------------------------- */

/**
 * After a successful sign-up, the student confirms their email first.
 * The exam they picked (if any) is carried forward, so onboarding can start from it.
 *
 * The email address is NOT put in the web address. Addresses are stored in
 * browser history and in server logs, so personal details stay out of them.
 */
export function afterSignupHref(exam: ExamId | null): string {
    return exam ? `/verify-email?exam=${exam}` : '/verify-email';
}

/**
 * Reads the exam from the web address the visitor arrived on, e.g. /signup?exam=waec.
 * Uses the same safe check as the rest of the site: anything not on the list is ignored.
 */
export function examFromSignupAddress(raw: string | string[] | undefined): ExamId | null {
    return parseExam(raw);
}