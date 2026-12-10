# Project status

Last updated: (date you save this)

## Decisions

- Brand name: Phoenix Tutelage
- Motto: Arena for building academic champions
- Social links: placeholders until real addresses are supplied
- Features: marked "Coming soon" until each one is live

## Pages and parts

| Area | Status | Notes |
|---|---|---|
| Database and security rules | Done, tested | Migrations run without error. Student role blocked from session, credential and answer tables. |
| Backend profile route `/me/profile` | Done, tested | Requires a live session. Returns four fields only. |
| Session route `/auth/session` | Partly tested | Signed-out case works. Signed-in case needs a live session. |
| CORS | Done, tested | Website on port 3001 is allowed. Other origins get no allow header. |
| Home page | Built, not wired | Logic in lib/pages/home.ts. Not connected to /auth/session yet. |
| Login page | Logic written | Not connected to a server route. |
| Sign-up page | Logic written | Not connected. Route written, not tested. |
| Sign-up route `/auth/signup` | Written, not tested | Needs email sender for the confirmation step. |
| Login route | Not written | Next backend build after sign-up is tested. |
| Verify email | Not started | |
| Onboarding | Not started | |
| Tutor side | Not started | |
| Email sender | Not chosen | Development uses console mode only. |

## Before the next build

1. Fix missing images: public/brand/phoenix-emblem.png and public/home/hero.jpg.
2. Run API on port 3000 and website on port 3001, each in its own terminal.
3. Decide the email provider, or confirm console mode for development.