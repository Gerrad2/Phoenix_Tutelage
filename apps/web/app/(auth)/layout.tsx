import type { ReactNode } from 'react';
import './auth.css';

export default function AuthLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <main className="phoenix-auth-page">
            {children}
        </main>
    );
}