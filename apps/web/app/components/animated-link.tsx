"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

const MotionLink = motion.create(Link);

interface AnimatedLinkProps {
    href: string;
    children: ReactNode;
    className?: string;
}

export default function AnimatedLink({
    href,
    children,
    className = "",
}: AnimatedLinkProps) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <MotionLink
            href={href}
            className={className}
            whileHover={
                shouldReduceMotion
                    ? undefined
                    : { x: 3 }
            }
            whileTap={
                shouldReduceMotion
                    ? undefined
                    : { scale: 0.98 }
            }
            transition={{
                duration: 0.2,
                ease: "easeOut",
            }}
        >
            {children}
        </MotionLink>
    );
}