/**
 * Exams
 *
 * The two exams Phoenix supports, and a safe way to read the exam from a web address.
 *
 * A web address can carry the exam, for example /signup?exam=jamb. Anyone can type
 * anything into an address, so the value is checked here before the app uses it.
 * Anything that is not on the list is ignored, and the visitor simply sees no exam chosen.
 */

// The only exams the app accepts. "as const" keeps them as exact values,
// so a typo elsewhere in the code is caught by TypeScript.
export const EXAM_IDS = ['jamb', 'waec'] as const;

// One of the exam ids above, e.g. 'jamb'.
export type ExamId = (typeof EXAM_IDS)[number];

// The name shown to students for each exam.
export const EXAM_LABELS: Record<ExamId, string> = {
    jamb: 'JAMB / UTME',
    waec: 'WAEC / WASSCE',
};

/**
 * Turns the raw value of an ?exam= address into a valid exam id, or null.
 *
 * Next.js can give the value as text, as a list of texts (if the address repeats
 * the parameter), or as nothing at all. This handles all three.
 */
export function parseExam(raw: string | string[] | undefined): ExamId | null {
    // If the address repeats ?exam=, take the first one only.
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value) return null;

    // Lowercase and trim, so "JAMB" and " jamb " both work.
    const normalised = value.trim().toLowerCase();

    // Check against the list. Anything else returns null.
    return (EXAM_IDS as readonly string[]).includes(normalised) ? (normalised as ExamId) : null;
}