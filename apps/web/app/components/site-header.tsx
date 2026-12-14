"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Theme = "light" | "dark";

const HOME_SECTIONS = [
    "home",
    "examinations",
    "cbt-practice",
    "learning-services",
    "latest-news",
    "student-tools",
] as const;

export default function SiteHeader() {
    const pathname = usePathname();

    const [isScrolled, setIsScrolled] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isExaminationsOpen, setIsExaminationsOpen] = useState(false);
    const [activeSection, setActiveSection] = useState("home");
    const [theme, setTheme] = useState<Theme>("dark");

    const headerRef = useRef<HTMLElement>(null);

    const isExaminationPage = pathname.startsWith("/examinations/");
    const isHomePage = pathname === "/";

    // Load saved theme
    useEffect(() => {
        const savedTheme = localStorage.getItem("phoenix-theme");

        const initialTheme: Theme =
            savedTheme === "light" || savedTheme === "dark"
                ? savedTheme
                : document.documentElement.dataset.theme === "light"
                    ? "light"
                    : "dark";

        setTheme(initialTheme);
        document.documentElement.dataset.theme = initialTheme;
    }, []);

    // Switch theme
    const toggleTheme = () => {
        const newTheme: Theme = theme === "dark" ? "light" : "dark";

        setTheme(newTheme);
        document.documentElement.dataset.theme = newTheme;
        localStorage.setItem("phoenix-theme", newTheme);
    };

    // Track scrolling and active homepage section
    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 30);

            if (pathname !== "/") return;

            let currentSection = "home";

            for (const sectionId of HOME_SECTIONS) {
                const section = document.getElementById(sectionId);

                if (
                    section &&
                    section.getBoundingClientRect().top <= 170
                ) {
                    currentSection = sectionId;
                }
            }

            setActiveSection(currentSection);
        };

        handleScroll();

        window.addEventListener("scroll", handleScroll, {
            passive: true,
        });

        return () => {
            window.removeEventListener("scroll", handleScroll);
        };
    }, [pathname]);

    // Update active navigation when route changes
    useEffect(() => {
        if (pathname === "/") {
            const hash = window.location.hash.replace("#", "");

            if (
                HOME_SECTIONS.includes(
                    hash as (typeof HOME_SECTIONS)[number]
                )
            ) {
                setActiveSection(hash);
            } else {
                setActiveSection("home");
            }
        } else if (pathname.startsWith("/examinations/")) {
            setActiveSection("examinations");
        } else {
            setActiveSection("");
        }

        setIsMenuOpen(false);
        setIsExaminationsOpen(false);
    }, [pathname]);

    // Close menus when clicking outside or pressing Escape
    useEffect(() => {
        if (!isMenuOpen && !isExaminationsOpen) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (
                headerRef.current &&
                !headerRef.current.contains(event.target as Node)
            ) {
                setIsMenuOpen(false);
                setIsExaminationsOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsMenuOpen(false);
                setIsExaminationsOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isMenuOpen, isExaminationsOpen]);

    // Close mobile menu when returning to desktop
    useEffect(() => {
        const desktopQuery = window.matchMedia("(min-width: 851px)");

        const handleResize = () => {
            if (desktopQuery.matches) {
                setIsMenuOpen(false);
                setIsExaminationsOpen(false);
            }
        };

        desktopQuery.addEventListener("change", handleResize);

        return () => {
            desktopQuery.removeEventListener("change", handleResize);
        };
    }, []);

    const closeMenu = () => {
        setIsMenuOpen(false);
        setIsExaminationsOpen(false);
    };

    const toggleMenu = () => {
        setIsMenuOpen((previous) => !previous);
    };

    const isActive = (sectionId: string) =>
        isHomePage && activeSection === sectionId;

    const sectionLink = (sectionId: string) => `/#${sectionId}`;

    const themeButton = (
        <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"
                } mode`}
            aria-pressed={theme === "light"}
            title={`Switch to ${theme === "dark" ? "light" : "dark"
                } mode`}
        >
            <span aria-hidden="true">
                {theme === "dark" ? "☀" : "☾"}
            </span>
        </button>
    );

    return (
        <header
            ref={headerRef}
            className={`site-header ${isScrolled ? "header-scrolled" : ""
                }`}
        >
            <div className="header-inner">

                {/* BRAND */}
                <Link
                    href="/"
                    className="header-brand"
                    onClick={closeMenu}
                >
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

                {/* MAIN NAVIGATION */}
                <nav
                    id="phoenix-mobile-navigation"
                    className={`main-nav ${isMenuOpen ? "mobile-nav-open" : ""
                        }`}
                    aria-label="Main navigation"
                >
                    <Link
                        href="/"
                        className={
                            isActive("home") ? "nav-active" : ""
                        }
                        aria-current={
                            isHomePage && activeSection === "home"
                                ? "page"
                                : undefined
                        }
                        onClick={closeMenu}
                    >
                        Home
                    </Link>

                    {/* EXAMINATIONS DROPDOWN */}
                    <div
                        className={`nav-dropdown ${isExaminationsOpen ? "dropdown-open" : ""
                            }`}
                    >
                        <button
                            type="button"
                            className={`nav-dropdown-trigger ${isExaminationPage ||
                                isActive("examinations")
                                ? "nav-active"
                                : ""
                                }`}
                            aria-expanded={isExaminationsOpen}
                            aria-haspopup="true"
                            onClick={() =>
                                setIsExaminationsOpen((open) => !open)
                            }
                        >
                            Examinations

                            <span
                                className="nav-dropdown-chevron"
                                aria-hidden="true"
                            >

                            </span>
                        </button>

                        <div className="nav-dropdown-menu">
                            <Link
                                href="/examinations/jamb"
                                onClick={closeMenu}
                            >
                                JAMB / UTME
                            </Link>

                            <Link
                                href="/examinations/post-utme"
                                onClick={closeMenu}
                            >
                                Post-UTME
                            </Link>

                            <Link
                                href="/examinations/waec"
                                onClick={closeMenu}
                            >
                                WAEC / WASSCE
                            </Link>

                            <Link
                                href={sectionLink("examinations")}
                                onClick={closeMenu}
                            >
                                All Examinations
                            </Link>
                        </div>
                    </div>

                    <Link
                        href={sectionLink("cbt-practice")}
                        className={
                            isActive("cbt-practice")
                                ? "nav-active"
                                : ""
                        }
                        onClick={closeMenu}
                    >
                        CBT Practice
                    </Link>

                    <Link
                        href={sectionLink("learning-services")}
                        className={
                            isActive("learning-services")
                                ? "nav-active"
                                : ""
                        }
                        onClick={closeMenu}
                    >
                        Resources
                    </Link>

                    <Link
                        href={sectionLink("latest-news")}
                        className={
                            isActive("latest-news")
                                ? "nav-active"
                                : ""
                        }
                        onClick={closeMenu}
                    >
                        Education News
                    </Link>

                    <Link
                        href={sectionLink("student-tools")}
                        className={
                            isActive("student-tools")
                                ? "nav-active"
                                : ""
                        }
                        onClick={closeMenu}
                    >
                        Study Tools
                    </Link>

                    {/* MOBILE ACCOUNT ACTIONS */}
                    <div className="mobile-nav-actions">
                        {themeButton}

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

                {/* DESKTOP ACTIONS */}
                <div className="header-actions">
                    <label className="subject-search">
                        <span aria-hidden="true">⌕</span>

                        <input
                            type="search"
                            placeholder="Search subjects..."
                            aria-label="Search subjects"
                        />
                    </label>

                    {themeButton}

                    <Link
                        href="/login"
                        className="login-link"
                    >
                        Login
                    </Link>

                    <Link
                        href="/signup"
                        className="button button-gold header-signup"
                    >
                        Sign Up
                    </Link>
                </div>

                {/* MOBILE MENU BUTTON */}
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