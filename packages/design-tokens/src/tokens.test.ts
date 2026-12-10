import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { palette, themes } from './tokens';
import { contrastRatio, hue, hexToRgb } from './contrast';

const allColours = (): string[] => {
    const out: string[] = [];
    const walk = (v: unknown): void => {
        if (typeof v === 'string') out.push(v);
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(palette);
    walk(themes);
    return out;
};

describe('palette', () => {
    it('contains only valid 6-digit hex colours', () => {
        for (const c of allColours()) assert.doesNotThrow(() => hexToRgb(c), c);
    });

    it('excludes purple (hue 250 to 320 degrees), per the brief', () => {
        for (const c of allColours()) {
            const h = hue(c);
            assert.ok(h < 250 || h > 320, `${c} has a purple hue (${h.toFixed(0)} deg)`);
        }
    });
});

describe('theme contrast (WCAG AA, 4.5:1 for text)', () => {
    for (const [name, t] of Object.entries(themes)) {
        it(`${name}: body text on background`, () => {
            assert.ok(contrastRatio(t.text, t.bg) >= 4.5);
        });
        it(`${name}: muted text on background`, () => {
            assert.ok(contrastRatio(t.muted, t.bg) >= 4.5);
        });
        it(`${name}: text on surface`, () => {
            assert.ok(contrastRatio(t.text, t.surface) >= 4.5);
        });
        it(`${name}: label on primary button`, () => {
            assert.ok(contrastRatio(t.onPrimary, t.primary) >= 4.5);
        });
    }
});