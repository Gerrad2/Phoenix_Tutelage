'use client';

/**
 * Shared form fields for the sign-in and sign-up pages.
 *
 * Field: a labelled text box.
 * PasswordField: a labelled password box with a Show / Hide button.
 *
 * Labels stay visible at all times, because placeholder text disappears
 * once someone starts typing and is hard to read on a phone.
 * Text is 16px (text-base), so phones do not zoom in when a box is tapped.
 */

import { useState, type InputHTMLAttributes } from 'react';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
    label: string;   // the visible label above the box
    id: string;      // links the label to the box, so tapping the label focuses it
    error?: string;  // a message to show under the box, if the value is wrong
};

// The shared look of every text box: tall enough to tap, rounded, dark.
const INPUT =
    'min-h-12 w-full rounded-xl border border-white/15 bg-navy-900 px-4 text-base text-white placeholder:text-slate-500 focus:border-blue-400';

export function Field({ label, id, error, ...inputProps }: FieldProps) {
    // A unique id for the error message, so the box can point to it.
    const errorId = `${id}-error`;

    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium text-slate-200">
                {label}
            </label>
            <input
                id={id}
                className={INPUT}
                // aria-invalid: tells screen readers this box has a problem.
                aria-invalid={error ? true : undefined}
                // aria-describedby: reads the error message out when the box is focused.
                aria-describedby={error ? errorId : undefined}
                // Everything else (type, value, onChange, autoComplete) passes straight through.
                {...inputProps}
            />
            {error && (
                <p id={errorId} className="text-sm text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}

export function PasswordField({ label, id, error, ...inputProps }: Omit<FieldProps, 'type'>) {
    // false: the password is hidden as dots. true: it is shown as readable text.
    const [visible, setVisible] = useState(false);
    const errorId = `${id}-error`;

    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium text-slate-200">
                {label}
            </label>
            {/* relative: lets the Show button sit inside the right edge of the box. */}
            <div className="relative">
                <input
                    id={id}
                    // Switches the box between dots and text.
                    type={visible ? 'text' : 'password'}
                    // pr-24: leaves room on the right so typed text never runs under the button.
                    className={`${INPUT} pr-24`}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    {...inputProps}
                />
                <button
                    type="button" // "button", not "submit": pressing Show must not submit the form.
                    onClick={() => setVisible((current) => !current)}
                    // Tells screen readers what pressing the button will do.
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    // h-10: a 40px target at the right edge, comfortable to tap.
                    className="absolute inset-y-0 right-1 my-auto flex h-10 items-center rounded-lg px-3 text-sm font-medium text-blue-400 hover:text-blue-300"
                >
                    {visible ? 'Hide' : 'Show'}
                </button>
            </div>
            {error && (
                <p id={errorId} className="text-sm text-red-400">
                    {error}
                </p>
            )}
        </div>
    );
}