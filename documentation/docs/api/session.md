# GET /auth/session

**Purpose:** tells the website whether the visitor is signed in. Returns only a yes or no.

**Request:** no body. Optional header: Authorization: Bearer <token>.

**Response:** 200 OK with {"signedIn": true} or {"signedIn": false}.

**Rules:**
- No token, a bad token, a revoked session, or an expired session all return false.
- The response never includes the user id, email or any account details.
- The session must be live in public.auth_sessions (not revoked, not expired).

**Browser access:** only the origin in WEB_ORIGIN is allowed (http://localhost:3001 in development).

**How to test:**
1. curl.exe http://localhost:3000/auth/session returns {"signedIn":false}.
2. Browser console on localhost:3001: fetch('http://localhost:3000/auth/session', {credentials:'include'}) returns signedIn false.
3. With a live session: returns true. Revoked session: returns false. Not yet tested.

**Status:** signed-out case tested. Signed-in case pending a session from login.