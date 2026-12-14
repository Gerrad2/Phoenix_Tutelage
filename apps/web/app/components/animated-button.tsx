"use client";

import { motion, useReducedMotion } from "motion/react";
import type { HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";

interface AnimatedButtonProps extends HTMLMotionProps<"button"> {
    children: ReactNode;
}

export default function AnimatedButton({
    children,
    className = "",
    ...props
}: AnimatedButtonProps) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <motion.button
            className={`animated-button ${className}`}
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : {
                        y: -3,
                        scale: 1.025,
                    }
            }
            whileTap={
                shouldReduceMotion
                    ? undefined
                    : {
                        scale: 0.96,
                    }
            }
            transition={{
                type: "spring",
                stiffness: 400,
                damping: 17,
            }}
            {...props}
        >
            {children}
        </motion.button>
    );
}