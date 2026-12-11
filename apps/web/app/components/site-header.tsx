
"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export default function SiteHeader() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const headerRef = useRef<HTMLElement>(null);

    // Handle header scroll effect
    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 30);
        };

        window.addEventListener("scroll", handleScroll, {
            passive: true,
        });

        handleScroll();

        return () => {
            window.removeEventListener("scroll", handleScroll);
        };
    }, []);

    // Close menu when clicking outside or pressing Escape
    useEffect(() => {
        if (!isMenuOpen) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (
                headerRef.current &&
                !headerRef.current.contains(event.target as Node)
            ) {
                setIsMenuOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsMenuOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isMenuOpen]);

    // Close mobile menu when returning to desktop width
    useEffect(() => {
        const desktopQuery = window.matchMedia("(min-width: 851px)");

        const handleResize = () => {
            if (desktopQuery.matches) {
                setIsMenuOpen(false);
            }
        };

        desktopQuery.addEventListener("change", handleResize);

        return () => {
            desktopQuery.removeEventListener("change", handleResize);
        };
    }, []);

    const closeMenu = () => {
        setIsMenuOpen(false);
    };

    const toggleMenu = () => {
        setIsMenuOpen((previous) => !previous);
    };

    return (
        <header
            ref={headerRef}
            className={`site-header ${isScrolled ? "header-scrolled" : ""}`}
        >
            <div className="header-inner">

                <Link href="/" className="header-brand" onClick={closeMenu}>
                    <span className="header-brand-icon">
                        <Image
                            src="/images/phoenix-logo.png"
                            alt="Phoenix Tutelage logo"
                            width={52}
                            height={52}
                            priority
                        />
                    </span>

                    <span className="header-brand-name">
                        PHOENIX
                        <small>Tutelage</small>
                    </span>
                </Link>

                <nav
                    id="phoenix-mobile-navigation"
                    className={`main-nav ${isMenuOpen ? "mobile-nav-open" : ""
                        }`}
                    aria-label="Main navigation"
                >
                    <Link href="/" className="nav-active" onClick={closeMenu}>
                        Home
                    </Link>

                    <Link href="/about" onClick={closeMenu}>
                        About
                    </Link>

                    <Link href="/explore" onClick={closeMenu}>
                        Explore Learning
                    </Link>

                    <Link href="/resources" onClick={closeMenu}>
                        Resources
                    </Link>

                    <Link href="/help" onClick={closeMenu}>
                        Help & Support
                    </Link>

                    <Link href="/contact" onClick={closeMenu}>
                        Contact
                    </Link>

                    <div className="mobile-nav-actions">
                        <Link
                            href="/login"
                            className="login-link"
                            onClick={closeMenu}
                        >
                            Login
                        </Link>

                        <Link
                            href="/signup"
                            className="button button-gold header-signup"
                            onClick={closeMenu}
                        >
                            Sign Up
                        </Link>
                    </div>
                </nav>

                <div className="header-actions">
                    <label className="subject-search">
                        <span aria-hidden="true">⌕</span>

                        <input
                            type="search"
                            placeholder="Search subjects..."
                            aria-label="Search subjects"
                        />
                    </label>

                    <Link href="/login" className="login-link">
                        Login
                    </Link>

                    <Link
                        href="/signup"
                        className="button button-gold header-signup"
                    >
                        Sign Up
                    </Link>
                </div>

                <button
                    type="button"
                    className={`mobile-menu-toggle ${isMenuOpen ? "menu-open" : ""
                        }`}
                    aria-label={
                        isMenuOpen
                            ? "Close navigation menu"
                            : "Open navigation menu"
                    }
                    aria-expanded={isMenuOpen}
                    aria-controls="phoenix-mobile-navigation"
                    onClick={toggleMenu}
                >
                    <span />
                    <span />
                    <span />
                </button>

            </div>
        </header>
    );
}
