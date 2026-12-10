/**
 * Auth layout
 *
 * Wraps the login and sign-up pages. The header and footer come from the
 * root layout, so this file only centres the form and sets its width.
 */

import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
    // max-w-md: about 448px wide on large screens, full width on phones.
    // py-6 on phones, py-12 on laptops: more room above the form on bigger screens.
    return <div className="mx-auto w-full max-w-md px-4 py-6 md:py-12">{children}</div>;
}