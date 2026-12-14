"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface AnimatedBadgeProps {
    children: ReactNode;
    className?: string;
    pulse?: boolean;
}

export default function AnimatedBadge({
    children,
    className = "",
    pulse = false,
}: AnimatedBadgeProps) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <motion.span
            className={`animated-badge ${className}`}
            initial={
                shouldReduceMotion
                    ? false
                    : { opacity: 0, scale: 0.85 }
            }
            animate={{ opacity: 1, scale: 1 }}
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : { y: -2, scale: 1.05 }
            }
            transition={{
                type: "spring",
                stiffness: 350,
                damping: 18,
            }}
        >
            {children}

            {pulse && !shouldReduceMotion && (
                <motion.span
                    className="animated-badge-pulse"
                    aria-hidden="true"
                    animate={{
                        scale: [1, 1.5, 1],
                        opacity: [0.5, 0, 0.5],
                    }}
                    transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeInOut",
                    }}
                />
            )}
        </motion.span>
    );
}