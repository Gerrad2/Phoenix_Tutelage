/**
 * Validation rules
 *
 * The checks for the email and password boxes. These are plain functions:
 * they take text in and return a message (or nothing) out. No screen code here.
 *
 * The same rules will run again on the server later. The browser check is only
 * for convenience; the server check is the one that protects the account.
 */

// The rules, in one place. Change a number here and every form follows.
export const RULES = {
    emailMaxLength: 254,      // the longest email address the standard allows
    passwordMinLength: 8,     // the minimum from the project's security rules
    passwordMaxLength: 128,   // a ceiling, so nobody can send a huge password to the server
} as const;

// One message per field that has a problem. A field with no problem has no entry.
export type FormErrors<Field extends string> = Partial<Record<Field, string>>;

// Something, then @, then something, then a dot, then something. Not a full standard check,
// but it catches the common typos (a missing @, a missing dot).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Returns a message if the email is not usable, or undefined if it is fine.
 * Spaces at the start or end are removed first, since phones often add them.
 */
export function checkEmail(raw: string): string | undefined {
    const value = raw.trim();

    if (value.length === 0) return 'Enter your email address.';
    if (value.length > RULES.emailMaxLength) return 'That email address is too long.';
    if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address, like name@example.com.';

    return undefined;
}

/**
 * The login check for the password. It only checks that something was typed.
 * It does not check the length, because a password created before a rule change
 * must still be able to log in.
 */
export function checkLoginPassword(raw: string): string | undefined {
    if (raw.length === 0) return 'Enter your password.';
    if (raw.length > RULES.passwordMaxLength) return 'That password is too long.';

    return undefined;
}

/**
 * The sign-up check for the password. It applies the full length rules,
 * because this is where a new password is chosen.
 */
export function checkNewPassword(raw: string): string | undefined {
    if (raw.length < RULES.passwordMinLength) {
        return `Use at least ${RULES.passwordMinLength} characters.`;
    }
    if (raw.length > RULES.passwordMaxLength) return 'That password is too long.';

    return undefined;
}

// The shape of what the login form sends.
export type LoginInput = { email: string; password: string };

/**
 * Checks the whole login form. Returns an empty object when everything is fine,
 * so the caller can test with "Object.keys(errors).length === 0".
 */
export function validateLogin(input: LoginInput): FormErrors<keyof LoginInput> {
    const errors: FormErrors<keyof LoginInput> = {};

    const emailError = checkEmail(input.email);
    if (emailError) errors.email = emailError;

    const passwordError = checkLoginPassword(input.password);
    if (passwordError) errors.password = passwordError;

    return errors;
}

// The shape of what the sign-up form sends.
export type SignupInput = { email: string; password: string };

/** Checks the whole sign-up form, using the stricter password rule. */
export function validateSignup(input: SignupInput): FormErrors<keyof SignupInput> {
    const errors: FormErrors<keyof SignupInput> = {};

    const emailError = checkEmail(input.email);
    if (emailError) errors.email = emailError;

    const passwordError = checkNewPassword(input.password);
    if (passwordError) errors.password = passwordError;

    return errors;
}

/** True when a form has at least one message to show. */
export function hasErrors<Field extends string>(errors: FormErrors<Field>): boolean {
    return Object.keys(errors).length > 0;
}