/**
 * SiteHeader
 *
 * The top bar on every page. It has three parts:
 * 1. The brand: the emblem and name, which return to the home page.
 * 2. The main menu, shown on extra-large screens. Groups open as dropdowns.
 * 3. The actions: a search box (extra-large only), Login (small screens and up),
 *    Sign Up (every size), and a Menu button on phones and tablets that opens
 *    every link in one panel.
 *
 * Dropdowns use <details>. It opens and closes with no JavaScript, so it works
 * on any phone, even while the page is still loading.
 */

import Image from 'next/image';
import Link from 'next/link';
import { Icon, ICONS } from '../ui/icon';
import { BRAND, NAV } from '../../content/site';

export function SiteHeader() {
    return (
        // relative and z-50: the dropdowns float above the page content.
        <header className="relative z-50 bg-brand-navy text-white">
            {/* h-16: a fixed bar height. max-w-6xl: the same width as the page content. */}
            <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
                {/* Brand. min-w-0 and truncate let the name shorten on very small phones instead of pushing the buttons off screen. */}
                <Link href="/" className="flex min-w-0 items-center gap-2.5 font-bold tracking-wide">
                    {/* alt="": the name beside it already says what the link is. */}
                    <Image src="/brand/phoenix-emblem.png" alt="" width={40} height={40} priority className="h-9 w-9 shrink-0" />
                    <span className="truncate text-sm md:text-base">{BRAND.toUpperCase()}</span>
                </Link>

                {/* Main menu. Hidden below extra-large screens, where the Menu button takes over. */}
                <nav aria-label="Main" className="hidden items-center gap-1 text-sm font-medium xl:flex">
                    {NAV.map((entry) =>
                        // 'children' in entry: true for a menu group, false for a single link.
                        'children' in entry ? (
                            <details key={entry.label} className="group relative">
                                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-full px-3 hover:text-brand-yellow [&::-webkit-details-marker]:hidden">
                                    {entry.label}
                                    {/* The arrow turns over when the dropdown is open. */}
                                    <Icon d={ICONS.chevronDown} className="h-4 w-4 transition group-open:rotate-180" />
                                </summary>

                                {/* The dropdown panel. absolute: it floats over the page instead of pushing it down. */}
                                <div className="absolute left-0 top-12 z-50 min-w-56 rounded-2xl bg-white p-2 text-brand-ink shadow-2xl">
                                    {entry.children.map((child) => (
                                        <Link key={child.href} href={child.href} className="block rounded-xl px-4 py-2.5 hover:bg-brand-sky">
                                            {child.label}
                                        </Link>
                                    ))}
                                </div>
                            </details>
                        ) : (
                            <Link key={entry.href} href={entry.href} className="whitespace-nowrap rounded-full px-3 py-2 hover:text-brand-yellow">
                                {entry.label}
                            </Link>
                        ),
                    )}
                </nav>

                {/* Actions, on the right. */}
                <div className="flex shrink-0 items-center gap-2 md:gap-3">
                    {/* Search: extra-large screens only. Not connected yet. */}
                    <label className="hidden items-center gap-2 rounded-full bg-white px-4 py-2 text-brand-ink xl:flex">
                        <Icon d={ICONS.search} className="h-4 w-4 text-slate-500" />
                        <span className="sr-only">Search subjects</span>
                        <input
                            type="search"
                            placeholder="Search subjects..."
                            className="w-40 bg-transparent text-sm placeholder:text-slate-500 focus:outline-none"
                        />
                    </label>

                    {/* Login: an outline button, from small screens up. */}
                    <Link
                        href="/login"
                        className="hidden min-h-11 items-center rounded-full border-2 border-white px-5 text-sm font-semibold hover:bg-white hover:text-brand-ink sm:inline-flex"
                    >
                        Login
                    </Link>

                    {/* Sign Up: yellow, the main action, on every size. */}
                    <Link
                        href="/signup"
                        className="inline-flex min-h-11 items-center rounded-full bg-brand-yellow px-4 text-sm font-bold text-brand-ink hover:brightness-110 md:px-5"
                    >
                        Sign Up
                    </Link>

                    {/* Phone and tablet menu. Every link is listed in one panel, with group headings. */}
                    <details className="relative xl:hidden">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-full border-2 border-white px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                            Menu
                        </summary>

                        {/* max-h-[80vh] and overflow-y-auto keep the panel on screen on short phones. */}
                        <nav
                            aria-label="Mobile"
                            className="absolute right-0 top-14 z-50 max-h-[80vh] w-72 overflow-y-auto rounded-2xl bg-white p-3 text-brand-ink shadow-2xl"
                        >
                            {NAV.map((entry) =>
                                'children' in entry ? (
                                    <div key={entry.label} className="mt-2 first:mt-0">
                                        {/* The group heading, e.g. "Resources", above its links. */}
                                        <p className="px-4 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                                            {entry.label}
                                        </p>
                                        {entry.children.map((child) => (
                                            <Link key={child.href} href={child.href} className="block rounded-xl px-4 py-3 hover:bg-brand-sky">
                                                {child.label}
                                            </Link>
                                        ))}
                                    </div>
                                ) : (
                                    <Link key={entry.href} href={entry.href} className="block rounded-xl px-4 py-3 font-medium hover:bg-brand-sky">
                                        {entry.label}
                                    </Link>
                                ),
                            )}

                            {/* Login is listed here only on phones, where the top bar has no room for it. */}
                            <Link href="/login" className="mt-2 block rounded-xl px-4 py-3 font-medium hover:bg-brand-sky sm:hidden">
                                Login
                            </Link>
                        </nav>
                    </details>
                </div>
            </div>
        </header>
    );
}