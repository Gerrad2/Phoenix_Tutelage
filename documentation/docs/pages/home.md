# Home page

**Purpose:** the first page a visitor sees. Explains Phoenix Tutelage and sends visitors to sign-up or to their learning area.

**Who sees it:** visitor, signed-in student

**Files:**
- app/(public)/page.tsx
- lib/pages/home.ts (rules)
- content/home.ts (words and image paths)
- components/landing/* (sections)
- components/layout/* (header and footer)
- content/site.ts (brand, menu, footer links)
- app/globals.css (colours and base styles)

**Rules:**
- A signed-in student never sees a sign-up prompt.
- Visitors see sign-up in the header and the hero, and in the closing band.
- Testimonials appear only when real, consented ones exist.
- Every feature shows "Coming soon" until it is live.
- Brand name: Phoenix Tutelage.

**Needs from the server:** a yes or no for "signed in", from GET /auth/session. Not connected yet.

**How to test:**
1. Logic: headerActions(false) gives Login and Sign Up. headerActions(true) gives My learning only.
2. Logic: heroPrimaryAction(false, 'jamb') gives /signup?exam=jamb.
3. Browser at 375px: logo, Sign Up and Menu fit on one line. No sideways scroll.
4. Browser at 1440px: full menu, two-column hero.
5. Missing image shows alt text, which means a file is not in public/home/.

**Status:** structure written, logic written, not wired, signed-in state not tested.

**Open questions:**
- Pages not built yet (About, Explore, Subjects, Resources, Help, Policies, Contact, Learn) show "not found" for now.
- Social links: placeholders.