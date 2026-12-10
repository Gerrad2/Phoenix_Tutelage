'use client';
// 'use client' is needed because this bar highlights the tab you are on,
// which means it reads the current page address in the browser.

/**
 * MobileNav
 *
 * The bottom tab bar for phones. Hidden on tablets and laptops (md:hidden).
 * It stays fixed to the bottom of the screen, so the main actions are
 * always within thumb reach.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// The five tabs. The order here is the order on screen, left to right.
// Each href is the page the tab opens. Pages not built yet will show "not found"
// until we create them.
const TABS = [
    { label: 'Home', href: '/' },
    { label: 'Learn', href: '/learn' },
    { label: 'Practice', href: '/practice' },
    { label: 'Ask Pheo', href: '/ask' },
    { label: 'Profile', href: '/profile' },
];

export function MobileNav() {
    // The address of the page the visitor is on, e.g. "/learn".
    const pathname = usePathname();

    return (
        <nav
            aria-label="Mobile"
            // fixed + bottom-0: pinned to the bottom of the screen.
            // z-40: stays above the page content.
            // md:hidden: removed from the layout on tablets and laptops.
            className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-navy-950/95 backdrop-blur md:hidden"
            // Leaves space under the bar for iPhones with a home indicator bar.
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
            <ul className="mx-auto grid max-w-md grid-cols-5">
                {TABS.map((tab) => {
                    // The Home tab is active only on the exact home address.
                    // Other tabs are active when the address starts with their path.
                    const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);

                    return (
                        <li key={tab.href}>
                            <Link
                                href={tab.href}
                                // Tells screen readers which tab is the current page.
                                aria-current={active ? 'page' : undefined}
                                // min-h-14: a tall, easy-to-tap target.
                                className={`flex min-h-14 items-center justify-center text-xs ${active ? 'font-semibold text-blue-400' : 'text-slate-400'
                                    }`}
                            >
                                {tab.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}