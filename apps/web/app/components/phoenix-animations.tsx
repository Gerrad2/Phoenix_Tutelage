"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function PhoenixAnimations() {
    useEffect(() => {
        const media = gsap.matchMedia();

        media.add(
            "(prefers-reduced-motion: no-preference)",
            () => {

                /* =====================================
                   HERO INTRO ANIMATION
                ===================================== */

                const heroIntro = gsap.timeline({
                    defaults: {
                        ease: "power3.out",
                    },
                });

                heroIntro
                    .from(".hero-image", {
                        scale: 1.14,
                        autoAlpha: 0,
                        duration: 1.8,
                        ease: "power2.out",
                    })
                    .from(
                        ".hero-eyebrow",
                        {
                            y: 25,
                            autoAlpha: 0,
                            filter: "blur(8px)",
                            duration: 0.8,
                        },
                        "-=1.1"
                    )
                    .from(
                        ".hero-content h1",
                        {
                            y: 55,
                            autoAlpha: 0,
                            filter: "blur(10px)",
                            duration: 1.1,
                        },
                        "-=0.45"
                    )
                    .from(
                        ".hero-description",
                        {
                            y: 30,
                            autoAlpha: 0,
                            duration: 0.9,
                        },
                        "-=0.65"
                    )
                    .from(
                        ".hero-actions > *",
                        {
                            y: 25,
                            scale: 0.96,
                            autoAlpha: 0,
                            duration: 0.8,
                            stagger: 0.12,
                        },
                        "-=0.5"
                    )
                    .from(
                        ".hero-trust > *",
                        {
                            y: 15,
                            autoAlpha: 0,
                            duration: 0.7,
                            stagger: 0.1,
                        },
                        "-=0.4"
                    );


                /* =====================================
                   FLOATING HERO IMAGE
                ===================================== */

                gsap.to(".hero-artwork", {
                    y: -10,
                    duration: 4.5,
                    ease: "sine.inOut",
                    repeat: -1,
                    yoyo: true,
                });


                /* =====================================
                   HERO BACKGROUND MOVEMENT
                ===================================== */

                gsap.to(".hero-background-glow", {
                    x: 15,
                    y: -10,
                    scale: 1.04,
                    duration: 8,
                    ease: "sine.inOut",
                    repeat: -1,
                    yoyo: true,
                });


                /* =====================================
                   HOMEPAGE SECTION REVEALS
                ===================================== */

                const revealCards = [
                    ".examination-card",
                    ".learning-service-card",
                    ".student-tool-card",
                    ".about-value-card",
                    ".benefit-card",
                    ".contact-card",
                ].join(", ");

                const revealGroups = [
                    ".cbt-content",
                    ".cbt-visual",
                    ".split-content",
                    ".split-visual",
                    ".resources-content",
                    ".news-placeholder",
                    ".community-content",
                    ".community-visual",
                    ".about-intro",
                    ".help-intro",
                    ".faq-item",
                    ".partnerships-container > *",
                    ".final-cta-content > *",
                ].join(", ");


                gsap.utils
                    .toArray<HTMLElement>("[data-phoenix-reveal]")
                    .forEach((section) => {

                        const cards = section.querySelectorAll(revealCards);
                        const groups = section.querySelectorAll(revealGroups);

                        const timeline = gsap.timeline({
                            scrollTrigger: {
                                trigger: section,
                                start: "top 85%",
                                once: true,
                            },
                        });

                        if (cards.length > 0) {
                            timeline.from(cards, {
                                y: 45,
                                autoAlpha: 0,
                                scale: 0.97,
                                duration: 0.85,
                                stagger: 0.13,
                                ease: "power3.out",
                            });
                        }

                        if (groups.length > 0) {
                            timeline.from(
                                groups,
                                {
                                    y: 35,
                                    autoAlpha: 0,
                                    filter: "blur(6px)",
                                    duration: 1,
                                    stagger: 0.15,
                                    ease: "power3.out",
                                },
                                cards.length > 0 ? "-=0.35" : 0
                            );
                        }

                        if (cards.length === 0 && groups.length === 0) {
                            timeline.from(section, {
                                y: 35,
                                autoAlpha: 0,
                                duration: 0.9,
                                ease: "power3.out",
                            });
                        }
                    });


                /* =====================================
                   SECTION HEADING ANIMATIONS
                ===================================== */

                gsap.utils
                    .toArray<HTMLElement>(".section-heading")
                    .forEach((heading) => {

                        gsap.from(heading.children, {
                            y: 25,
                            autoAlpha: 0,
                            duration: 0.8,
                            stagger: 0.12,
                            ease: "power3.out",
                            scrollTrigger: {
                                trigger: heading,
                                start: "top 88%",
                                once: true,
                            },
                        });
                    });


                /* =====================================
                   FAQ INTERACTION
                ===================================== */

                const faqItems = gsap.utils.toArray<HTMLDetailsElement>(
                    ".faq-item"
                );

                faqItems.forEach((item) => {
                    const summary = item.querySelector("summary");
                    const toggle = item.querySelector(".faq-toggle");

                    if (!summary || !toggle) return;

                    summary.addEventListener("click", () => {
                        gsap.to(toggle, {
                            rotate: item.open ? 0 : 45,
                            duration: 0.3,
                            ease: "power2.out",
                        });
                    });
                });




                /* =====================================
                   FOOTER ENTRANCE
                ===================================== */

                gsap.from(".footer-main > *", {
                    y: 30,
                    autoAlpha: 0,
                    duration: 0.8,
                    stagger: 0.12,
                    ease: "power3.out",
                    scrollTrigger: {
                        trigger: ".site-footer",
                        start: "top 90%",
                        once: true,
                    },
                });


                /* =====================================
                   REFRESH SCROLL POSITIONS
                ===================================== */

                ScrollTrigger.refresh();
            }
        );

        return () => {
            media.revert();
        };

    }, []);

    return null;
}