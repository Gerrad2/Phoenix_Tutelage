/**
 * Site content
 *
 * The brand name, the motto, the menu, the footer links and the social links.
 * They live here, not in the layout code, so a change is made in one place.
 */

// The brand name. Used in the header, the footer, the page titles and the copyright line.
export const BRAND = 'Phoenix Tutelage';

// The motto shown in the footer. Change it here and it updates everywhere it appears.
export const MOTTO = 'Arena for building academic champions';

// The line at the very bottom of the page.
export const COPYRIGHT = `© 2026 ${BRAND}. All rights reserved.`;

// One link in a menu.
export type NavLink = { label: string; href: string };

// A menu item that opens into a list of links, e.g. "Resources".
export type NavGroup = { label: string; children: NavLink[] };

// Either kind of menu item.
export type NavEntry = NavLink | NavGroup;

// The main menu, in the order shown on screen.
export const NAV: NavEntry[] = [
    { label: 'Home', href: '/' },
    { label: 'About', href: '/about' },
    {
        label: 'Explore Learning',
        children: [
            { label: 'JAMB Preparation', href: '/explore?exam=jamb' },
            { label: 'WAEC Preparation', href: '/explore?exam=waec' },
            { label: 'Subject Catalogue', href: '/subjects' },
        ],
    },
    {
        label: 'Resources',
        children: [
            { label: 'Past Questions', href: '/resources/past-questions' },
            { label: 'Lessons', href: '/resources/lessons' },
            { label: 'Flashcards', href: '/resources/flashcards' },
        ],
    },
    {
        label: 'Help & Support',
        children: [
            { label: 'Help Centre', href: '/help' },
            { label: 'Policies', href: '/policies' },
        ],
    },
    { label: 'Contact', href: '/contact' },
];

// The links in the footer.
export const FOOTER_LINKS: NavLink[] = [
    { label: 'About', href: '/about' },
    { label: 'Explore Learning', href: '/explore' },
    { label: 'Help & Support', href: '/help' },
    { label: 'Privacy Policy', href: '/policies#privacy' },
    { label: 'Terms of Service', href: '/policies#terms' },
    { label: 'Contact', href: '/contact' },
];

// The social links. Replace each "#" with the real address once you have it.
// "letter" is the text shown in the circle until real icons are added.
export const SOCIALS = [
    { label: 'Facebook', letter: 'f', href: '#' },
    { label: 'X', letter: 'X', href: '#' },
    { label: 'YouTube', letter: 'Y', href: '#' },
    { label: 'Telegram', letter: 'T', href: '#' },
];