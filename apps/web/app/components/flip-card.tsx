"use client";

import {
    useState,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import "./flip-card.css";

interface FlipCardProps {
    front: ReactNode;
    back: ReactNode;
    className?: string;
    frontClassName?: string;
    backClassName?: string;
    label: string;
}

function isInteractiveElement(target: EventTarget | null) {
    return (
        target instanceof Element &&
        Boolean(
            target.closest(
                "a, button, input, textarea, select, summary, [data-no-flip]"
            )
        )
    );
}

export default function FlipCard({
    front,
    back,
    className = "",
    frontClassName = "",
    backClassName = "",
    label,
}: FlipCardProps) {
    const [isFlipped, setIsFlipped] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    const showBack = isFlipped || isHovered;
    const shouldReduceMotion = useReducedMotion();

    function toggleFlip() {
        setIsFlipped((current) => !current);
    }

    function handleClick(event: MouseEvent<HTMLDivElement>) {
        if (isInteractiveElement(event.target)) return;
        toggleFlip();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.target !== event.currentTarget) return;

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            toggleFlip();
        }

        if (event.key === "Escape") {
            setIsFlipped(false);
        }
    }

    return (
        <div
            className={`phoenix-flip-card ${showBack ? "is-flipped" : ""} ${className}`}
            data-reduced-motion={shouldReduceMotion ? "true" : "false"}
            role="group"
            tabIndex={0}
            aria-label={label}
            aria-expanded={isFlipped}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <div className="phoenix-flip-card__inner">
                <div
                    className={`phoenix-flip-card__face phoenix-flip-card__front ${frontClassName}`}
                    aria-hidden={isFlipped}
                    inert={isFlipped}
                >
                    {front}
                </div>

                <div
                    className={`phoenix-flip-card__face phoenix-flip-card__back ${backClassName}`}
                    aria-hidden={!isFlipped}
                    inert={!isFlipped}
                >
                    {back}
                </div>
            </div>
        </div>
    );
}