"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface AnimatedPanelProps {
    children: ReactNode;
    className?: string;
}

export default function AnimatedPanel({
    children,
    className = "",
}: AnimatedPanelProps) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <motion.div
            className={`animated-panel ${className}`}
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : {
                        y: -5,
                        scale: 1.01,
                        borderColor: "var(--phoenix-gold)",
                    }
            }
            transition={{
                type: "spring",
                stiffness: 280,
                damping: 22,
            }}
        >
            {children}
        </motion.div>
    );
}