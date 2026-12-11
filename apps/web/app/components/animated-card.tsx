
"use client";

import { motion } from "motion/react";
import type { ReactNode, MouseEvent, CSSProperties } from "react";

export default function AnimatedCard({
    children,
    className = "",
    "data-phoenix-reveal-child": revealChild,
}: {
    children: ReactNode;
    className?: string;
    "data-phoenix-reveal-child"?: boolean;
}) {
    function handlePointerMove(event: MouseEvent<HTMLDivElement>) {
        const card = event.currentTarget;
        const rect = card.getBoundingClientRect();

        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;

        const rotateY = (x - 0.5) * 8;
        const rotateX = (0.5 - y) * 8;

        card.style.setProperty("--pointer-x", `${x * 100}%`);
        card.style.setProperty("--pointer-y", `${y * 100}%`);
        card.style.setProperty("--tilt-x", `${rotateX}deg`);
        card.style.setProperty("--tilt-y", `${rotateY}deg`);
    }

    function handlePointerLeave(event: MouseEvent<HTMLDivElement>) {
        const card = event.currentTarget;

        card.style.setProperty("--pointer-x", "50%");
        card.style.setProperty("--pointer-y", "50%");
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
    }

    return (
        <motion.div
            className={`animated-card ${className}`}
            data-phoenix-reveal-child={revealChild ? "" : undefined}
            onMouseMove={handlePointerMove}
            onMouseLeave={handlePointerLeave}
            style={{
                "--pointer-x": "50%",
                "--pointer-y": "50%",
                "--tilt-x": "0deg",
                "--tilt-y": "0deg",
            } as CSSProperties}
            whileHover={{ y: -5, scale: 1.012 }}
            whileTap={{ scale: 0.985 }}
            transition={{
                type: "spring",
                stiffness: 260,
                damping: 22,
                mass: 0.7,
            }}
        >
            {children}
        </motion.div>
    );
}
