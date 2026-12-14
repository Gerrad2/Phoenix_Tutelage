"use client";

import {
    useMotionValue,
    useInView,
    animate,
    useReducedMotion,
    useMotionValueEvent,
} from "motion/react";

import { useEffect, useRef, useState } from "react";

interface AnimatedCounterProps {
    value: number;
    duration?: number;
    prefix?: string;
    suffix?: string;
    className?: string;
}

export default function AnimatedCounter({
    value,
    duration = 2,
    prefix = "",
    suffix = "",
    className = "",
}: AnimatedCounterProps) {
    const ref = useRef<HTMLSpanElement>(null);

    const isInView = useInView(ref, {
        once: true,
        amount: 0.5,
    });

    const shouldReduceMotion = useReducedMotion();

    const count = useMotionValue(0);

    const [displayValue, setDisplayValue] = useState("0");

    useMotionValueEvent(count, "change", (latest) => {
        setDisplayValue(Math.round(latest).toLocaleString());
    });

    useEffect(() => {
        if (!isInView) return;

        if (shouldReduceMotion) {
            count.set(value);
            return;
        }

        const controls = animate(count, value, {
            duration,
            ease: "easeOut",
        });

        return () => controls.stop();
    }, [isInView, shouldReduceMotion, count, value, duration]);

    return (
        <span
            ref={ref}
            className={className}
        >
            {prefix}
            {displayValue}
            {suffix}
        </span>
    );
}