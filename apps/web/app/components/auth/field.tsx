import type { InputHTMLAttributes } from 'react';
import { useState } from 'react';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    error?: string;
};

export function Field({
    id,
    label,
    error,
    ...props
}: FieldProps) {
    return (
        <div className="auth-field">
            <label htmlFor={id}>{label}</label>

            <input
                id={id}
                {...props}
                aria-invalid={Boolean(error)}
            />

            {error && (
                <span className="auth-field-error">
                    {error}
                </span>
            )}
        </div>
    );
}

export function PasswordField({
    id,
    label,
    error,
    ...props
}: FieldProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="auth-field">
            <label htmlFor={id}>{label}</label>

            <div className="auth-password-wrapper">
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    {...props}
                    aria-invalid={Boolean(error)}
                />

                <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                >
                    {visible ? 'Hide' : 'Show'}
                </button>
            </div>

            {error && (
                <span className="auth-field-error">
                    {error}
                </span>
            )}
        </div>
    );
}