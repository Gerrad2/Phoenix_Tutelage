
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
                // HERO INTRO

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
                        clearProps: "transform,opacity,visibility",
                    })
                    .from(
                        ".hero-eyebrow",
                        {
                            y: 25,
                            autoAlpha: 0,
                            filter: "blur(8px)",
                            duration: 0.8,
                            clearProps: "transform,opacity,visibility,filter",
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
                            clearProps: "transform,opacity,visibility,filter",
                        },
                        "-=0.45"
                    )
                    .from(
                        ".hero-description",
                        {
                            y: 30,
                            autoAlpha: 0,
                            duration: 0.9,
                            clearProps: "transform,opacity,visibility",
                        },
                        "-=0.65"
                    )
                    .from(
                        ".hero-actions",
                        {
                            y: 25,
                            scale: 0.96,
                            autoAlpha: 0,
                            duration: 0.8,
                            clearProps: "transform,opacity,visibility",
                        },
                        "-=0.5"
                    )
                    .from(
                        ".hero-trust",
                        {
                            y: 15,
                            autoAlpha: 0,
                            duration: 0.7,
                            clearProps: "transform,opacity,visibility",
                        },
                        "-=0.4"
                    );

                // FLOATING HERO ARTWORK

                gsap.to(".hero-artwork img", {
                    y: -10,
                    rotate: 0.4,
                    duration: 4.5,
                    ease: "sine.inOut",
                    repeat: -1,
                    yoyo: true,
                });

                // AMBIENT HERO BACKGROUND

                gsap.to(".hero-background-glow", {
                    x: 18,
                    y: -12,
                    scale: 1.04,
                    duration: 8,
                    ease: "sine.inOut",
                    repeat: -1,
                    yoyo: true,
                });

                // FEATURE ITEMS

                gsap.from(".feature-item", {
                    y: 26,
                    scale: 0.97,
                    autoAlpha: 0,
                    duration: 0.75,
                    stagger: 0.12,
                    ease: "power3.out",
                    immediateRender: false,
                    scrollTrigger: {
                        trigger: ".feature-strip",
                        start: "top 88%",
                        once: true,
                    },
                });

                // SECTION REVEALS

                gsap.utils
                    .toArray<HTMLElement>("[data-phoenix-reveal]")
                    .forEach((element) => {
                        const children = element.querySelectorAll(
                            "[data-phoenix-reveal-child]"
                        );

                        if (children.length > 0) {
                            gsap.from(children, {
                                y: 45,
                                autoAlpha: 0,
                                filter: "blur(8px)",
                                duration: 1.3,
                                stagger: 0.28,
                                ease: "power3.out",
                                clearProps:
                                    "transform,opacity,visibility,filter",
                                immediateRender: false,
                                scrollTrigger: {
                                    trigger: element,
                                    start: "top 88%",
                                    once: true,
                                },
                            });
                        } else {
                            gsap.from(element, {
                                y: 35,
                                autoAlpha: 0,
                                duration: 0.9,
                                ease: "power3.out",
                                clearProps:
                                    "transform,opacity,visibility",
                                immediateRender: false,
                                scrollTrigger: {
                                    trigger: element,
                                    start: "top 84%",
                                    once: true,
                                },
                            });
                        }
                    });

                // REFRESH SCROLL POSITIONS

                ScrollTrigger.refresh();
            }
        );

        // CLEANUP

        return () => {
            media.revert();
        };
    }, []);

    return null;
}
