/**
 * Auth form state
 *
 * The login and sign-up forms move through the same steps. This file describes
 * those steps as data, and a reducer decides the next state from an event.
 *
 * A reducer is a function: (current state, event) => next state. It does not
 * change anything in place and it does not touch the screen. That makes it easy
 * to test with plain inputs and outputs.
 */

import type { FormErrors } from '../validation';

// Where the form is in its life.
//   idle:       nothing sent yet, or the visitor has changed a box since the last attempt
//   submitting: the details are being sent; the button should be disabled
//   failed:     the server or the checks said no; a message is shown
//   done:       the request succeeded; the page should move on
export type AuthStatus = 'idle' | 'submitting' | 'failed' | 'done';

// Everything the form needs to remember at one moment.
// The "Field" type says which boxes exist, e.g. 'email' | 'password'.
export type AuthState<Field extends string> = {
    status: AuthStatus;
    errors: FormErrors<Field>; // one message per box, if that box has a problem
    message: string;           // a message for the whole form, e.g. "Wrong password"
};

// The events the form can react to.
export type AuthEvent<Field extends string> =
    | { type: 'validation-failed'; errors: FormErrors<Field> } // the local checks found problems
    | { type: 'request-started' }                              // the details left the browser
    | { type: 'request-failed'; message: string }              // the server said no
    | { type: 'request-succeeded' }                            // the server said yes
    | { type: 'field-changed'; field: Field }                  // the visitor edited a box
    | { type: 'reset' };                                       // clear everything

// The state before anything has happened.
export function initialAuthState<Field extends string>(): AuthState<Field> {
    return { status: 'idle', errors: {}, message: '' };
}

/**
 * The reducer. Given where the form is now and something that happened,
 * it returns where the form should be next.
 */
export function authReducer<Field extends string>(
    state: AuthState<Field>,
    event: AuthEvent<Field>,
): AuthState<Field> {
    switch (event.type) {
        case 'validation-failed':
            // Show the field messages. Nothing was sent, so the status goes back to idle.
            return { status: 'failed', errors: event.errors, message: '' };

        case 'request-started':
            // Lock the form while the request is in flight, and clear old messages.
            return { status: 'submitting', errors: {}, message: '' };

        case 'request-failed':
            // Show the server's message for the whole form, e.g. "Wrong email or password."
            return { status: 'failed', errors: state.errors, message: event.message };

        case 'request-succeeded':
            // The form is finished. The page will move on from here.
            return { status: 'done', errors: {}, message: '' };

        case 'field-changed': {
            // The visitor is correcting something. Remove only that box's message,
            // so the other messages stay until the next submit.
            const { [event.field]: _cleared, ...rest } = state.errors;
            return { ...state, errors: rest as FormErrors<Field>, status: state.status === 'failed' ? 'idle' : state.status };
        }

        case 'reset':
            return initialAuthState<Field>();
    }
}

/** True while the form should not accept another submit. */
export function isBusy<Field extends string>(state: AuthState<Field>): boolean {
    return state.status === 'submitting';
}