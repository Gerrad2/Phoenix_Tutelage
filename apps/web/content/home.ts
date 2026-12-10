/**
 * Home page content
 *
 * Every word and link on the home page lives here, not in the layout code.
 * To change a headline or a button, edit this file and save. Nothing else needs to change.
 *
 * "as const" tells TypeScript these values never change, so it can check
 * that icon names and other fields are used correctly.
 */

export const HOME = {
    // HERO: the first screen a visitor sees.
    hero: {
        eyebrow: 'Learn smarter. Practise better.',
        headline: { lead: 'Your success', accent: 'starts here.' },
        body: 'Prepare for JAMB, WAEC and more with Phoenix, the smart learning platform built for Nigerian students.',
        primary: { label: 'Start learning', href: '/signup' },
        secondary: { label: 'Explore subjects', href: '/explore' },
        photoAlt: 'A smiling student in school uniform giving a thumbs-up, with a school building behind her',
    },

    // EXAMS: the two pathways. Each item is one card.
    exams: {
        kicker: 'Choose your exam',
        title: 'Start with the exam you are sitting',
        text: 'You can add the other one later.',
        items: [
            {
                title: 'JAMB / UTME',
                badge: 'University entry',
                accent: 'bg-green-600',         // full class name, so Tailwind includes it
                logo: '/home/jamb-logo.png',
                logoAlt: 'JAMB logo',
                text: 'Prepare for university entry with lessons and practice questions.',
                cta: 'Start preparing',
                href: '/signup?exam=jamb',
            },
            {
                title: 'WAEC / WASSCE',
                badge: 'School certificate',
                accent: 'bg-brand-blue',
                logo: '/home/waec-logo.png',
                logoAlt: 'WAEC logo',
                text: 'Prepare for your school certificate with topic-by-topic practice.',
                cta: 'Start preparing',
                href: '/signup?exam=waec',
            },
        ],
    },

    // JOURNEY: four steps, in order.
    journey: {
        kicker: 'How it works',
        title: 'From sign-up to practice in four steps',
        steps: [
            { n: '1', icon: 'userPlus', title: 'Create your account', text: 'Sign up with your email and a password.' },
            { n: '2', icon: 'book', title: 'Choose your path', text: 'Pick JAMB or WAEC, then your subjects.' },
            { n: '3', icon: 'play', title: 'Learn and practise', text: 'Short lessons first, then practice questions.' },
            { n: '4', icon: 'check', title: 'Review your mistakes', text: 'See what you missed, then try it again.' },
        ],
    },

    // PILLARS: what the product will do. All are marked as coming soon until they are built.
    pillars: {
        kicker: 'What you get',
        title: 'Built around how Nigerian students study',
        items: [
            { icon: 'book', title: 'Lessons', text: 'Short lessons for each topic in your exam.', comingSoon: true },
            { icon: 'target', title: 'Practice questions', text: 'Topic practice first, then timed practice.', comingSoon: true },
            { icon: 'bot', title: 'Ask Pheo', text: 'Step-by-step explanations that give hints before answers.', comingSoon: true },
            { icon: 'chart', title: 'Progress', text: 'See which topics still need more work.', comingSoon: true },
            { icon: 'users', title: 'Study groups', text: 'Study with other students preparing for the same exam.', comingSoon: true },
            { icon: 'shield', title: 'Private by default', text: 'Your study records stay with your account.', comingSoon: true },
        ],
    },

    // WHY: the reasons, shown beside the closing call to action.
    why: {
        kicker: 'Why Phoenix',
        title: 'One place for lessons, practice and progress',
        reasons: [
            'Covers JAMB/UTME and WAEC/WASSCE',
            'Hints before answers, so you learn the method',
            'Your progress and mistakes stay with your account',
            'One account for lessons, practice and questions',
        ],
    },

    // CLOSING: the last call to action.
    closing: {
        title: 'Ready when you are.',
        text: 'Create your account and choose your exam in under a minute.',
        cta: { label: 'Create your account', href: '/signup' },
    },
} as const;