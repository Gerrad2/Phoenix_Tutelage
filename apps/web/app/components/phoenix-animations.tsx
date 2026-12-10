
"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export default function PhoenixAnimations() {
    useGSAP(() => {
        const media = gsap.matchMedia();

        media.add(
            "(prefers-reduced-motion: no-preference)",
            () => {
                // HERO TEXT ENTRANCE
                gsap.from(".hero-content > *", {
                    y: 30,
                    autoAlpha: 0,
                    duration: 0.85,
                    stagger: 0.14,
                    ease: "power3.out",
                });

                // HERO IMAGE ENTRANCE
                gsap.from(".hero-artwork", {
                    x: 45,
                    autoAlpha: 0,
                    duration: 1.1,
                    delay: 0.25,
                    ease: "power3.out",
                });

                // FEATURE ICONS ENTRANCE
                gsap.from(".feature-item", {
                    y: 22,
                    autoAlpha: 0,
                    duration: 0.7,
                    stagger: 0.12,
                    ease: "power2.out",
                    scrollTrigger: {
                        trigger: ".feature-strip",
                        start: "top 88%",
                        once: true,
                    },
                });

                // REUSABLE SCROLL REVEALS

                // REUSABLE SCROLL REVEALS
                gsap.utils
                    .toArray<HTMLElement>("[data-phoenix-reveal]")
                    .forEach((element) => {
                        gsap.from(element, {
                            y: 38,
                            autoAlpha: 0,
                            duration: 0.9,
                            ease: "power3.out",
                            clearProps: "all",
                            scrollTrigger: {
                                trigger: element,
                                start: "top 88%",
                                once: true,
                            },
                        });
                    });

            }
        );

        return () => media.revert();
    });

    return null;
}
