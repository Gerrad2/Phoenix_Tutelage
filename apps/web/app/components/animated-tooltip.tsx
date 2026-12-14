"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface AnimatedTooltipProps {
    children: ReactNode;
    content: string;
    position?: "top" | "bottom" | "left" | "right";
}

export default function AnimatedTooltip({
    children,
    content,
    position = "top",
}: AnimatedTooltipProps) {
    const [isVisible, setIsVisible] = useState(false);
    const shouldReduceMotion = useReducedMotion();

    return (
        <span
            className="animated-tooltip-wrapper"
            onMouseEnter={() => setIsVisible(true)}
            onMouseLeave={() => setIsVisible(false)}
            onFocus={() => setIsVisible(true)}
            onBlur={() => setIsVisible(false)}
        >
            {children}

            {isVisible && (
                <motion.span
                    role="tooltip"
                    className={`animated-tooltip animated-tooltip-${position}`}
                    initial={
                        shouldReduceMotion
                            ? false
                            : { opacity: 0, scale: 0.9, y: 5 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                >
                    {content}
                </motion.span>
            )}
        </span>
    );
}