/**
 * Home page logic
 *
 * Plain functions and data. No screen code, no database calls.
 *
 * One rule runs through this file: a signed-in student never sees a sign-up
 * prompt. Visitors see sign-up once, in the header and the hero. Signed-in
 * students see learning actions instead.
 *
 * The signed-in state is passed in as true or false. Where it comes from
 * (the session check) is added when the login route exists.
 */

import { EXAM_IDS, type ExamId } from '../exams';

/* ---------------------------------------------------------------------------
 * FEATURES
 * ------------------------------------------------------------------------- */

// Every feature the home page talks about.
export const FEATURE_IDS = ['lessons', 'practice', 'ask-pheo', 'progress', 'study-groups', 'privacy'] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

// Features that are built and working. Empty today, so everything reads "coming soon".
const LIVE_FEATURES: ReadonlySet<FeatureId> = new Set<FeatureId>([]);

// Whether a feature shows the "coming soon" label.
export function featureStatus(id: FeatureId): 'live' | 'coming-soon' {
    return LIVE_FEATURES.has(id) ? 'live' : 'coming-soon';
}

/* ---------------------------------------------------------------------------
 * HEADER ACTIONS
 * Signed out: Login and Sign Up. Signed in: one link to the learning area.
 * ------------------------------------------------------------------------- */

export type HeaderAction = { label: string; href: string; style: 'outline' | 'primary' };

export function headerActions(signedIn: boolean): HeaderAction[] {
    if (signedIn) {
        // One action only. No Login, no Sign Up.
        return [{ label: 'My learning', href: '/learn', style: 'primary' }];
    }
    return [
        { label: 'Login', href: '/login', style: 'outline' },
        { label: 'Sign Up', href: '/signup', style: 'primary' },
    ];
}

/* ---------------------------------------------------------------------------
 * HERO
 * Signed out: "Start learning" leads to sign-up, keeping the exam if one was picked.
 * Signed in: "Continue learning" leads to the learning area.
 * ------------------------------------------------------------------------- */

export type HeroAction = { label: string; href: string };

export function heroPrimaryAction(signedIn: boolean, exam: ExamId | null): HeroAction {
    if (signedIn) {
        return { label: 'Continue learning', href: '/learn' };
    }
    return {
        label: 'Start learning',
        href: exam ? `/signup?exam=${exam}` : '/signup',
    };
}

// The secondary button is the same for everyone: browsing is not a sign-up prompt.
export const HERO_SECONDARY_ACTION: HeroAction = { label: 'Explore subjects', href: '/explore' };

/* ---------------------------------------------------------------------------
 * EXAM CARDS
 * Signed out: the card leads to sign-up for that exam.
 * Signed in: the card leads to the learning area for that exam.
 * ------------------------------------------------------------------------- */

export function examHref(exam: ExamId, signedIn: boolean): string {
    return signedIn ? `/learn?exam=${exam}` : `/signup?exam=${exam}`;
}

export function examCards(signedIn: boolean): { exam: ExamId; href: string }[] {
    return EXAM_IDS.map((exam) => ({ exam, href: examHref(exam, signedIn) }));
}

/* ---------------------------------------------------------------------------
 * SECTIONS
 * The sections shown, in order. Some are removed for signed-in students.
 * ------------------------------------------------------------------------- */

export const HOME_SECTIONS = ['hero', 'exams', 'journey', 'features', 'why', 'testimonials', 'closing'] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

// Real testimonials, each with the student's consent. Empty until they are collected.
export type Testimonial = { quote: string; name: string; role: string; consentRecorded: boolean };
const TESTIMONIALS: Testimonial[] = [];

/**
 * The sections to show, in order.
 *
 * - "testimonials" is left out until at least one approved testimonial exists.
 * - "closing" (the final sign-up call) is left out for signed-in students.
 *   They already have an account, so the page does not ask again.
 */
export function visibleSections(signedIn: boolean): HomeSection[] {
    const approved = TESTIMONIALS.filter((item) => item.consentRecorded);

    return HOME_SECTIONS.filter((section) => {
        if (section === 'testimonials') return approved.length > 0;
        if (section === 'closing') return !signedIn;
        return true;
    });
}

/* ---------------------------------------------------------------------------
 * CLOSING CALL
 * Only for visitors. Signed-in students never see it (see visibleSections).
 * ------------------------------------------------------------------------- */

export const CLOSING_ACTION: HeroAction = { label: 'Create your account', href: '/signup' };