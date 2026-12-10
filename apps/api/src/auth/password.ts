/**
 * Password hashing
 *
 * A password is never stored as typed. It is turned into a "hash": a scrambled
 * version that cannot be reversed. Checking a login means hashing what was typed
 * and comparing the result with the stored hash.
 *
 * The settings match the database rules in auth_credentials
 * (memory at least 19456 KiB, at least 2 iterations, at least 1 thread).
 * If the database rule changes, these numbers must change too.
 */

import * as argon2 from 'argon2';

// Returns the scrambled form of a password, as a text string ready to store.
// The options are written inline, not in a separate variable. TypeScript keeps
// the exact values this way, so the library's overload check passes.
// raw: false asks for the text hash, not raw bytes.
export function hashPassword(plain: string): Promise<string> {
    return argon2.hash(plain, {
        type: argon2.argon2id, // the variant the database requires
        memoryCost: 19456,     // memory used per hash, in KiB (about 19 MB)
        timeCost: 2,           // number of passes over that memory
        parallelism: 1,        // number of threads
        raw: false,            // return the text form of the hash
    });
}

// True if the typed password matches the stored hash.
export async function verifyPassword(storedHash: string, plain: string): Promise<boolean> {
    return argon2.verify(storedHash, plain);
}