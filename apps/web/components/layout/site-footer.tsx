/**
 * SiteFooter
 *
 * The bottom of every page. The brand and motto on the left, the footer links
 * in the middle, the social links on the right, and the copyright line below.
 * On phones everything stacks; on laptops it sits in one row.
 */

import Image from 'next/image';
import Link from 'next/link';
import { BRAND, COPYRIGHT, FOOTER_LINKS, MOTTO, SOCIALS } from '../../content/site';

export function SiteFooter() {
    return (
        // mt-16: space between the last section and the footer.
        <footer className="mt-16 bg-brand-navy-deep text-white">
            {/* Three columns on laptops: brand, links, social icons. */}
            <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 md:grid-cols-[auto_1fr_auto] md:items-center md:gap-10 md:px-8">
                {/* Brand block: emblem, name and motto. */}
                <div>
                    <div className="flex items-center gap-2.5 font-bold tracking-wide">
                        <Image src="/brand/phoenix-emblem.png" alt="" width={40} height={40} className="h-9 w-9" />
                        <span>{BRAND.toUpperCase()}</span>
                    </div>
                    <p className="mt-2 text-sm text-blue-200">{MOTTO}</p>
                </div>

                {/* Footer links. They wrap onto more lines on small screens. */}
                <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
                    {FOOTER_LINKS.map((item) => (
                        <Link key={item.href} href={item.href} className="hover:text-brand-yellow">
                            {item.label}
                        </Link>
                    ))}
                </nav>

                {/* Social links: round buttons. Each one has a label for screen readers. */}
                <div className="flex items-center gap-3">
                    {SOCIALS.map((social) => (
                        <a
                            key={social.label}
                            href={social.href}
                            aria-label={social.label}
                            className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-sm font-bold hover:bg-brand-yellow hover:text-brand-ink"
                        >
                            {social.letter}
                        </a>
                    ))}
                </div>
            </div>

            {/* The copyright line, separated from the links by a thin line. */}
            <p className="border-t border-white/10 px-4 py-5 text-center text-sm text-blue-200">{COPYRIGHT}</p>
        </footer>
    );
}