"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface AnimatedImageProps {
    children: ReactNode;
    className?: string;
}

export default function AnimatedImage({
    children,
    className = "",
}: AnimatedImageProps) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <motion.div
            className={`animated-image ${className}`}
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : {
                        y: -5,
                        scale: 1.015,
                    }
            }
            transition={{
                type: "spring",
                stiffness: 250,
                damping: 20,
            }}
        >
            {children}
        </motion.div>
    );
}