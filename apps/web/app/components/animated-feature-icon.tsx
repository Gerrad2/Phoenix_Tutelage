"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

export default function AnimatedFeatureIcon({
    children,
}: {
    children: ReactNode;
}) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <motion.span
            className="feature-icon"
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : {
                        y: -5,
                        scale: 1.08,
                        rotate: -3,
                    }
            }
            whileTap={
                shouldReduceMotion
                    ? undefined
                    : {
                        scale: 0.94,
                    }
            }
            transition={{
                type: "spring",
                stiffness: 350,
                damping: 15,
            }}
        >
            {children}
        </motion.span>
    );
}