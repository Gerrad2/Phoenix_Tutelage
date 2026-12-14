"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

interface AnimatedCardProps {
    children: ReactNode;
    className?: string;
}

export default function AnimatedCard({
    children,
    className = "",
}: AnimatedCardProps) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <motion.div
            className={className}
            style={{
                transformPerspective: 1000,
            }}
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : {
                        y: -8,
                        scale: 1.015,
                        rotateX: 2,
                        rotateY: -2,
                        boxShadow: "0 20px 45px rgba(0, 0, 0, 0.16)",
                    }
            }
            whileTap={
                shouldReduceMotion
                    ? undefined
                    : {
                        scale: 0.985,
                    }
            }
            transition={{
                type: "spring",
                stiffness: 280,
                damping: 20,
            }}
        >
            {children}
        </motion.div>
    );
}