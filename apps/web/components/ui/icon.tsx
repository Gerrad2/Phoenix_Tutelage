/**
 * Icon
 *
 * Small line icons drawn as SVG. Each icon is a single path string, so no icon
 * library is needed, and the file stays small.
 *
 * d: the drawing instructions for the icon, taken from ICONS below.
 * className: size and colour. The icon uses the current text colour,
 *            so a text-* class on the parent or on this element colours it.
 */

type IconProps = {
    d: string;          // the drawing instructions, e.g. ICONS.arrow
    className?: string; // size and colour classes; defaults to 24px
};

export function Icon({ d, className = 'h-6 w-6' }: IconProps) {
    return (
        <svg
            viewBox="0 0 24 24"           // the drawing space: 24 by 24 units
            fill="none"                   // outline style, not solid
            stroke="currentColor"         // draw with the current text colour
            strokeWidth={2}               // line thickness
            strokeLinecap="round"         // rounded line ends
            strokeLinejoin="round"        // rounded corners
            className={className}
            aria-hidden="true"            // decorative: the text next to it carries the meaning
            focusable="false"             // stops the icon taking focus when Tab is pressed
        >
            <path d={d} />
        </svg>
    );
}

// The drawings used across the site. Named, so the code says what each one shows.
// "as const" locks each entry, so a typo in an icon name shows up as an error.
export const ICONS = {
    arrow: 'M5 12h14M13 6l6 6-6 6',                                          // right arrow
    chevronDown: 'M6 9l6 6 6-6',                                             // small down arrow for dropdowns
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',          // magnifying glass
    bolt: 'M13 2 3 14h9l-1 8 10-12h-9l1-8z',                                 // lightning bolt
    target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', // bullseye
    bot: 'M12 3v3M7 9h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM9 14h.01M15 14h.01', // robot face
    chart: 'M3 3v18h18M8 17v-4M13 17V7M18 17v-7',                            // bar chart
    users: 'M16 11a3 3 0 1 0-6 0 3 3 0 0 0 6 0zM3 20a6 6 0 0 1 12 0M17 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6', // group of people
    userPlus: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6', // add a person
    book: 'M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z', // open book
    play: 'M8 5v14l11-7z',                                                   // play triangle
    circlePlay: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8l6 4-6 4z',  // play inside a circle
    trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3', // trophy
    graduation: 'M22 9 12 4 2 9l10 5 10-5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5', // graduation cap
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', // star
    check: 'M5 12l4 4 9-9',                                                  // tick mark
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',                   // shield
    question: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01', // question mark
    mail: 'M3 6h18v12H3zM3 7l9 6 9-6',                                       // envelope
} as const;

// The name of any icon in ICONS, e.g. 'arrow' or 'chart'. Use it to type a prop that picks an icon.
export type IconName = keyof typeof ICONS;