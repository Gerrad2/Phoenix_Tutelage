
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Image from "next/image";

export default function SiteHeader() {
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 30);
        };

        window.addEventListener("scroll", handleScroll, { passive: true });

        handleScroll();

        return () => {
            window.removeEventListener("scroll", handleScroll);
        };
    }, []);

    return (
        <header
            className={`site-header ${isScrolled ? "header-scrolled" : ""}`}
        >
            <div className="header-inner">

                <Link href="/" className="header-brand">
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


                <nav className="main-nav" aria-label="Main navigation">
                    <Link href="/" className="nav-active">Home</Link>
                    <Link href="/about">About</Link>
                    <Link href="/explore">Explore Learning</Link>
                    <Link href="/resources">Resources</Link>
                    <Link href="/help">Help & Support</Link>
                    <Link href="/contact">Contact</Link>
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

                    <Link href="/register" className="button button-gold header-signup">
                        Sign Up
                    </Link>
                </div>
            </div>
        </header>
    );
}
