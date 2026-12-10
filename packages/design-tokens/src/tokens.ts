// Single source of design tokens for web and mobile.
// Palette from the approved brief: blue, gold, white, yellow, orange, red. Purple is excluded.

export const palette = {
    blue: { 100: '#DBEAFE', 300: '#60A5FA', 500: '#2563EB', 600: '#1D4ED8', 700: '#1E40AF' },
    sky: { 400: '#3B82F6' },
    gold: { 500: '#F5B700', 700: '#8A6200' },
    orange: { 500: '#F97316', 600: '#EA580C' },
    red: { 500: '#EF4444', 600: '#DC2626' },
    green: { 500: '#22C55E', 600: '#15803D' },
    neutral: { 0: '#FFFFFF', 50: '#F5F7FB', 900: '#0A1222', 950: '#03091C' },
} as const;

export interface Theme {
    bg: string;
    surface: string;
    surfaceAlt: string;
    line: string;
    text: string;
    muted: string;
    primary: string;
    onPrimary: string;
    focus: string;
    accent: string;
}

export const themes = {
    dark: {
        bg: '#0A1222',
        surface: '#111B2E',
        surfaceAlt: '#172339',
        line: '#243450',
        text: '#EDF2FA',
        muted: '#9AA8C2',
        primary: palette.blue[500],
        onPrimary: '#FFFFFF',
        focus: '#FACC15',
        accent: palette.gold[500],
    },
    light: {
        bg: '#F5F7FB',
        surface: '#FFFFFF',
        surfaceAlt: '#F0F4FA',
        line: '#E2E8F2',
        text: '#0F1B33',
        muted: '#55637D',
        primary: palette.blue[600],
        onPrimary: '#FFFFFF',
        focus: palette.blue[600],
        accent: palette.gold[700],
    },
} satisfies Record<string, Theme>;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48 } as const;
export const radius = { control: 12, card: 18, pill: 999 } as const;
export const fontSize = { label: 11, body: 13, bodyLg: 15, section: 15, title: 20, display: 32 } as const;
export const minTouchTarget = 44;

export type ThemeName = keyof typeof themes;