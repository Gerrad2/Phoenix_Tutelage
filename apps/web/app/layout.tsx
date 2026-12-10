/**
 * Root layout
 *
 * Wraps every page. It sets the fonts, the page titles, the phone settings,
 * and places the header, the page and the footer in order.
 * The header and footer live in components/layout; the words live in content/site.ts.
 */

import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { BRAND } from '../content/site';
import { SiteHeader } from '../components/layout/site-header';
import { SiteFooter } from '../components/layout/site-footer';

// Load the Inter font. Next.js hosts it itself, so visitors don't wait on Google.
// The variable makes it available to the CSS as var(--font-inter).
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

// Page titles for browser tabs and search engines.
// The template adds the brand to every page title, e.g. "Login | Phoenix Tutelage".
export const metadata: Metadata = {
    title: { default: BRAND, template: `%s | ${BRAND}` },
    description: 'Learn, practise and prepare for JAMB and WAEC.',
};

// Phone settings: fit the screen width, and use the full screen including the notch.
export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#0a1f5c',  // the colour of the phone's browser bar
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="en" className={inter.variable} suppressHydrationWarning>
            {/* flex-col with min-h-screen: the footer always sits at the bottom, even on short pages.
          overflow-x-clip: stops full-width bands from causing a sideways scroll on laptops. */}
            <body className="flex min-h-screen flex-col overflow-x-clip bg-white text-brand-ink antialiased">
                {/* Skip link: keyboard users can jump straight to the content. Hidden until Tab is pressed. */}
                <a
                    href="#main"
                    className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-yellow focus:px-4 focus:py-2 focus:text-brand-ink"
                >
                    Skip to content
                </a>

                <SiteHeader />

                {/* flex-1: the page takes all the space left between the header and the footer.
            Pages built from Band stretch to the full screen width themselves.
            Other pages need their own wrapper with padding (see the note below). */}
                <main id="main" className="w-full flex-1">
                    {children}
                </main>

                <SiteFooter />
            </body>
        </html>
    );
}