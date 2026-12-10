import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { emailSchema, passwordSchema, uuidSchema } from './index';

describe('emailSchema', () => {
    it('trims and lower-cases', () => {
        assert.equal(emailSchema.parse('  Alex@Phoenix.NG  '), 'alex@phoenix.ng');
    });
    it('rejects a malformed address', () => {
        assert.equal(emailSchema.safeParse('not-an-email').success, false);
    });
});

describe('passwordSchema', () => {
    it('accepts 8 characters', () => {
        assert.equal(passwordSchema.safeParse('12345678').success, true);
    });
    it('rejects 7 characters', () => {
        assert.equal(passwordSchema.safeParse('1234567').success, false);
    });
});

describe('uuidSchema', () => {
    it('accepts a v4 UUID', () => {
        assert.equal(uuidSchema.safeParse('123e4567-e89b-42d3-a456-426614174000').success, true);
    });
    it('rejects plain text', () => {
        assert.equal(uuidSchema.safeParse('abc').success, false);
    });
});