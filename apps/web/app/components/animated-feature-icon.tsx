
"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

export default function AnimatedFeatureIcon({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <motion.span
            className="feature-icon"
            whileHover={{
                y: -5,
                scale: 1.08,
                rotate: -3,
            }}
            whileTap={{
                scale: 0.94,
            }}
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
