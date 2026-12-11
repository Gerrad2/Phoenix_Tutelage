
"use client";

import Link from "next/link";
import { motion } from "motion/react";
import type { ComponentProps } from "react";

type AnimatedLinkProps = ComponentProps<typeof Link>;

export default function AnimatedLink({
    children,
    className,
    ...props
}: AnimatedLinkProps) {
    return (
        <motion.span
            className="animated-link-wrapper"

            whileHover={{ y: -2, scale: 1.015 }}
            whileTap={{ scale: 0.97 }}
            transition={{
                type: "spring",
                stiffness: 350,
                damping: 20,
                mass: 0.6,
            }}

        >
            <Link {...props} className={className}>
                {children}
            </Link>
        </motion.span>
    );
}
