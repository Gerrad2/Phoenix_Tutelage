require('dotenv/config');                 // load .env so the secrets are available
const { SignJWT } = require('jose');      // the library that makes signed tokens
const { pool } = require('../src/db');    // the shared database connection

// A test-only helper. It makes a token for the newest live session.
// It does not create sessions. It only reads them.
(async () => {
    // Find the newest session that is not revoked and not expired.
    const r = await pool.query(
        `select id, user_id from public.auth_sessions
     where revoked_at is null and expires_at > now()
     order by created_at desc limit 1`,
    );
    if (r.rowCount === 0) {
        console.error('No live session. Stop: tell me before creating one.');
        process.exit(1);
    }
    const { id, user_id } = r.rows[0];

    // Build the token:
    // sid = the session id, sub = the user id, iss/aud = who issued it and who it's for,
    // and it expires in 15 minutes.
    const token = await new SignJWT({ sid: id })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user_id)
        .setIssuer(process.env.JWT_ISSUER)
        .setAudience(process.env.JWT_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime('15m')
        .sign(new TextEncoder().encode(process.env.JWT_SECRET));

    console.log(token);
    await pool.end(); // close the database connection so the script exits
})();