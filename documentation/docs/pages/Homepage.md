# PHOENIX TUTELAGE
## HOMEPAGE DOCUMENTATION
**Project:** Phoenix Tutelage  
**Development Phase:** Phase 1 — Public Website  
**Status:** Completed and Reviewed

---

## 1. Overview

The Phoenix Tutelage homepage is the main public entry point of the platform.

Its purpose is to introduce Phoenix Tutelage, communicate its educational services, help visitors explore available examination and learning options, and encourage students to create accounts.

The homepage is designed to provide a modern, premium, responsive experience across desktop, tablet, and mobile devices.

## 2. Homepage Structure

The homepage contains the following major sections:

### 2.1 Hero Section
- Introduces Phoenix Tutelage.
- Presents the platform's main value proposition.
- Includes prominent registration and navigation buttons.
- Features the main hero image and visual effects.

### 2.2 Examinations
- Introduces the examinations supported by Phoenix.
- Includes interactive examination cards.
- Provides additional examination information through flip-card interactions.

### 2.3 CBT Practice
- Introduces Phoenix's computer-based testing experience.
- Explains the benefits of practising with examination-style questions.
- Encourages students to get started.

### 2.4 Learning Services
- Presents the educational services offered by Phoenix.
- Introduces the different ways students can use the platform.

### 2.5 Past Questions
- Introduces the past-question learning feature.
- Promotes examination preparation.

### 2.6 Video Lessons
- Introduces the video-based learning experience.
- Provides an overview of how students will learn through educational videos.

### 2.7 Study Resources
- Introduces additional educational materials and study resources.

### 2.8 Education News
- Provides a section for educational updates and announcements.
- Full news functionality can be developed in a later phase.

### 2.9 Student Tools
- Introduces tools intended to support students during their learning journey.

### 2.10 Community
- Introduces the Phoenix student community.
- Promotes collaboration and interaction among learners.

### 2.11 About Phoenix
- Explains the purpose and identity of Phoenix Tutelage.
- Communicates the platform's educational mission.

### 2.12 Help Centre
- Provides a section for visitors seeking assistance and information.

### 2.13 Contact Us
Contains:
- General Enquiries.
- Technical Support.
- Partnership Enquiries.
- Contact enquiry form.

The partnership button automatically directs visitors to the contact form with the partnership enquiry option selected.

Email delivery is intentionally deferred until the official domain and email infrastructure are ready.

### 2.14 Partnerships
- Introduces partnership opportunities.
- Encourages interested organisations and individuals to contact Phoenix.

### 2.15 Final Call to Action
- Encourages visitors to create an account.
- Provides another entry point into the Phoenix platform.

### 2.16 Footer
Contains:
- Phoenix branding.
- Examination navigation.
- Learning and educational links.
- Information about Phoenix.
- Help and contact links.
- Account navigation.
- Back-to-top functionality.

---

## 3. Navigation

The homepage uses a top navigation header.

It provides access to:
- Home.
- Examinations.
- CBT Practice.
- Learning Services.
- Education News.
- Student Tools.
- Login.
- Sign Up.

The examination navigation includes:
- JAMB.
- Post-UTME.
- WAEC.

The header also includes:
- Responsive mobile navigation.
- Light and dark theme switching.
- Subject search interface.

---

## 4. Animations and Interactions

The homepage uses GSAP, ScrollTrigger, and Motion for animations.

Implemented effects include:

- Hero section entrance animations.
- Floating hero artwork.
- Animated background glow.
- Scroll-triggered section reveals.
- Animated section headings.
- Animated cards.
- Animated links.
- Animated feature icons.
- Animated images.
- Interactive examination flip cards.
- FAQ interactions.
- Footer entrance animation.

### Accessibility and Motion
The animation system accounts for users who enable reduced-motion preferences.

Interactive examination cards also support keyboard interaction.

---

## 5. Responsive Design

The homepage is designed to adapt to different screen sizes.

Supported layouts include:
- Desktop.
- Laptop.
- Tablet.
- Mobile phones.

Responsive adjustments include:
- Navigation changes.
- Flexible content layouts.
- Responsive card grids.
- Image resizing.
- Mobile-friendly spacing.
- Adaptable typography.
- Responsive contact form layouts.

The homepage has been checked at different viewport sizes, and its responsive behaviour has been confirmed.

---

## 6. Theme Support

The homepage supports:

**Light Mode**
- Light backgrounds.
- Appropriate text contrast.
- Consistent component styling.

**Dark Mode**
- Dark backgrounds.
- Adapted text and component colours.
- Consistent visual identity.

The theme switcher is available through the main navigation.

---

## 7. Technical Structure

Main homepage file:

`apps/web/app/(public)/page.tsx`

Global styling:

`apps/web/app/globals.css`

Main header:

`apps/web/app/components/site-header.tsx`

Animation component:

`apps/web/app/components/phoenix-animations.tsx`

Other reusable components include:
- AnimatedCard.
- AnimatedLink.
- AnimatedImage.
- AnimatedFeatureIcon.
- AnimatedPanel.
- AnimatedBadge.
- AnimatedTooltip.
- FlipCard.

The homepage uses reusable components to maintain consistency and simplify future development.

---

## 8. Functionality Status

| Feature | Status |
|---|---|
| Homepage navigation | Completed |
| Examination navigation | Completed |
| Login navigation | Completed |
| Signup navigation | Completed |
| Theme switching | Implemented |
| Mobile navigation | Implemented |
| Subject search interface | Implemented |
| Examination flip cards | Completed |
| Scroll animations | Completed |
| Hover animations | Completed |
| Contact enquiry interface | Implemented |
| Partnership enquiry selection | Completed |
| Responsive layouts | Reviewed |
| Email delivery | Deferred |
| Educational content management | Deferred |
| Student dashboards | Deferred |

---

## 9. Features Reserved for Later Phases

The homepage introduces several educational features that will receive their full functionality in later development phases.

These include:

- Past Questions.
- Video Lessons.
- Study Resources.
- Educational content management.
- Student learning progress.
- Community functionality.

Their presence on the homepage does not mean their complete backend functionality has already been implemented.

They will be connected to the central Phoenix educational system when the Educational Portal phase begins.

---

## 10. Quality Review

The following checks have been completed:

- Homepage animations work.
- Examination flip cards work.
- Contact section works.
- Partnership enquiry selection works.
- Internal homepage links have valid targets.
- Login and registration navigation routes exist.
- Mobile responsiveness has been reviewed.
- Next.js smooth-scroll configuration warning addressed.
- GitHub Actions CI checks passed.

---

## 11. Completion Status

**Phase 1 — Public Website: Homepage**

The homepage has been implemented, tested, and reviewed.

It is ready to serve as the public-facing foundation of Phoenix Tutelage.

Future development should preserve its existing working components and integrate new functionality without unnecessarily disrupting the established design, navigation, animations, or responsive layouts.