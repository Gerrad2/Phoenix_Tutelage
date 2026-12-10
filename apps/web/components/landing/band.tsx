/**
 * Band and SectionHeading
 *
 * Band: a full-width strip with a background colour. Its contents stay at a
 * readable width, the same as the header and footer.
 *
 * SectionHeading: the small label, large title and short line at the top of a section.
 */

import type { ReactNode } from 'react';

// The background and text colour for each strip. Full class names, so Tailwind finds them.
const TONES = {
    navy: 'bg-brand-navy text-white',
    sky: 'bg-brand-sky text-brand-ink',
    white: 'bg-white text-brand-ink',
} as const;

type BandProps = {
    tone: keyof typeof TONES; // which background to use
    id?: string;              // lets a link jump to this strip, e.g. href="#journey"
    children: ReactNode;      // what goes inside the strip
};

export function Band({ tone, id, children }: BandProps) {
    return (
        // left-1/2, w-screen and -translate-x-1/2 stretch this strip out of the narrow
        // column the layout sets, so the colour runs edge to edge.
        <section id={id} className={`relative left-1/2 w-screen -translate-x-1/2 ${TONES[tone]}`}>
            {/* Phones: 16px side padding and 56px top and bottom. Laptops: more room. */}
            <div className="mx-auto w-full max-w-6xl px-4 py-14 md:px-8 md:py-20">{children}</div>
        </section>
    );
}

type SectionHeadingProps = {
    kicker: string;  // small label above the title
    title: string;   // the main line
    text?: string;   // an optional short line under the title
    dark?: boolean;  // true on navy strips, so the text stays readable
};

export function SectionHeading({ kicker, title, text, dark = false }: SectionHeadingProps) {
    return (
        <header className="max-w-2xl">
            <p className={`text-xs font-bold uppercase tracking-[0.18em] ${dark ? 'text-brand-yellow' : 'text-brand-blue'}`}>
                {kicker}
            </p>
            <h2 className="mt-2 text-3xl font-extrabold leading-tight md:text-4xl">{title}</h2>
            {text && <p className={`mt-3 text-base ${dark ? 'text-blue-100' : 'text-slate-600'}`}>{text}</p>}
        </header>
    );
}