
import Image from "next/image";
import Link from "next/link";
import PhoenixAnimations from "../components/phoenix-animations";
import { motion } from "motion/react";
import AnimatedFeatureIcon from "../components/animated-feature-icon";
import AnimatedLink from "../components/animated-link";
import AnimatedCard from "../components/animated-card";


const features = [
    {
        icon: "learning",
        title: "Smart Learning",
        description: "Learn at your own pace",
    },
    {
        icon: "practice",
        title: "Practice Tests",
        description: "Build exam confidence",
    },
    {
        icon: "pheo",
        title: "Ask Pheo AI",
        description: "Get help when you need it",
    },
    {
        icon: "progress",
        title: "Track Progress",
        description: "See how far you've come",
    },
    {
        icon: "community",
        title: "Active Community",
        description: "Learn and grow together",
    },
];

const steps = [
    {
        number: "01",
        title: "Create Your Account",
        description: "Join Phoenix and set up your learning profile.",
    },
    {
        number: "02",
        title: "Choose Your Path",
        description: "Select your examination and subjects.",
    },
    {
        number: "03",
        title: "Learn and Practise",
        description: "Study lessons and test your understanding.",
    },
    {
        number: "04",
        title: "Track Your Progress",
        description: "Improve your performance as you prepare.",
    },
];

const benefits = [
    {
        icon: "◈",
        title: "Structured Learning",
        description: "Organised learning resources for your examination.",
    },
    {
        icon: "✦",
        title: "Exam-focused Practice",
        description: "Practise with questions designed around your exams.",
    },
    {
        icon: "↗",
        title: "Performance Tracking",
        description: "Understand your progress and areas to improve.",
    },
    {
        icon: "◎",
        title: "Student Community",
        description: "Connect, share ideas and learn with others.",
    },
];


function FeatureIcon({ name }: { name: string }) {
    const common = {
        width: 25,
        height: 25,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
    };

    switch (name) {
        case "learning":
            return (
                <svg {...common}>
                    <path d="M12 2L14.5 9.5 22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z" />
                    <path d="M19 2v4M17 4h4" />
                </svg>
            );

        case "practice":
            return (
                <svg {...common}>
                    <rect x="4" y="3" width="16" height="18" rx="3" />
                    <path d="M8 8h8M8 12h3" />
                    <path d="m12 16 2 2 4-4" />
                </svg>
            );

        case "pheo":
            return (
                <svg {...common}>
                    <rect x="4" y="7" width="16" height="13" rx="4" />
                    <path d="M12 3v4M9 3h6" />
                    <circle cx="9" cy="12" r="1" />
                    <circle cx="15" cy="12" r="1" />
                    <path d="M9 16h6M2 11v5M22 11v5" />
                </svg>
            );

        case "progress":
            return (
                <svg {...common}>
                    <path d="M3 3v18h18" />
                    <path d="m7 14 4-4 3 3 6-7" />
                    <path d="M15 6h5v5" />
                </svg>
            );

        case "community":
            return (
                <svg {...common}>
                    <circle cx="9" cy="8" r="3" />
                    <path d="M3 20v-2a6 6 0 0 1 12 0v2" />
                    <path d="M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2" />
                </svg>
            );

        default:
            return null;
    }
}


export default function HomePage() {
    return (
        <main className="homepage">
            <PhoenixAnimations />
            {/* HERO SECTION */}
            <section className="hero-section">
                <div className="hero-background-glow" />
                <div className="hero-particles" aria-hidden="true" />

                <div className="hero-container">
                    <div className="hero-content">
                        <span className="hero-eyebrow">
                            ARENA FOR BUILDING ACADEMIC WARLORDS
                        </span>

                        <h1>
                            Prepare.
                            <br />
                            Practise.
                            <br />
                            <span>Excel.</span>
                        </h1>

                        <p className="hero-description">
                            Your complete learning partner for JAMB, WAEC and beyond.
                            Learn, practise, track your progress and achieve your
                            academic goals with Phoenix.
                        </p>

                        <div className="hero-actions">
                            <AnimatedLink href="/signup" className="hero-primary-button">
                                Get Started <span>→</span>
                            </AnimatedLink>

                            <a
                                href="#exam-paths"
                                className="hero-secondary-button"
                            >
                                Explore Learning
                            </a>
                        </div>

                        <div className="hero-trust">
                            <span className="trust-indicator" />
                            A smarter way to prepare for your examinations
                        </div>
                    </div>


                    <div className="hero-artwork">
                        <Image
                            src="/images/phoenix-hero.png"
                            alt="Graduation cap and books representing academic achievement"
                            fill
                            priority
                            sizes="(max-width: 760px) 100vw, 50vw"
                            className="hero-image"
                        />
                    </div>

                </div>

                {/* FEATURE STRIP */}
                <div className="feature-strip">
                    {features.map((feature) => (
                        <AnimatedCard className="feature-item" key={feature.title}>

                            <AnimatedFeatureIcon>
                                <FeatureIcon name={feature.icon} />
                            </AnimatedFeatureIcon>


                            <div>
                                <h3>{feature.title}</h3>
                                <p>{feature.description}</p>
                            </div>
                        </AnimatedCard>
                    ))}
                </div>
            </section>

            {/* EXAMINATION PATHS */}

            <section
                id="exam-paths"
                className="exam-section"
                data-phoenix-reveal
            >
                <div className="section-heading">
                    <span className="section-eyebrow" data-phoenix-reveal-child>
                        YOUR LEARNING JOURNEY
                    </span>
                    <h2 data-phoenix-reveal-child>
                        Choose Your Examination Path
                    </h2>
                    <p data-phoenix-reveal-child>
                        Start preparing with a learning experience built around
                        your examination goals.
                    </p>
                </div>

                <div className="exam-grid">
                    <AnimatedCard
                        className="exam-card jamb-card"
                        data-phoenix-reveal-child
                    >
                        <div className="exam-card-mark">JAMB</div>

                        <div className="exam-card-content">
                            <span className="exam-label">UNIVERSITY ENTRANCE</span>
                            <h3>JAMB / UTME</h3>
                            <p>
                                Prepare for your university entrance examination
                                with focused lessons, practice questions and
                                performance tracking.
                            </p>

                            <AnimatedLink href="/signup" className="exam-link">
                                Get Started with JAMB <span>→</span>
                            </AnimatedLink>
                        </div>
                    </AnimatedCard>

                    <AnimatedCard
                        className="exam-card waec-card"
                        data-phoenix-reveal-child
                    >
                        <div className="exam-card-mark">WAEC</div>

                        <div className="exam-card-content">
                            <span className="exam-label">SECONDARY SCHOOL</span>
                            <h3>WAEC / WASSCE</h3>
                            <p>
                                Strengthen your understanding of important subjects
                                and prepare confidently for your examinations.
                            </p>

                            <AnimatedLink href="/signup" className="exam-link">
                                Get Started with WAEC <span>→</span>
                            </AnimatedLink>
                        </div>
                    </AnimatedCard>
                </div>
            </section>


            {/* HOW IT WORKS */}
            <section className="how-section" data-phoenix-reveal>

                <div className="section-heading">
                    <span className="section-eyebrow" data-phoenix-reveal-child>
                        YOUR JOURNEY STARTS HERE
                    </span>

                    <h2 data-phoenix-reveal-child>How Phoenix Works</h2>

                    <p data-phoenix-reveal-child>
                        Everything you need to move from preparation to progress.
                    </p>
                </div>



                <div className="steps-grid">
                    {steps.map((step) => (
                        <AnimatedCard
                            className="step-card"
                            key={step.number}
                            data-phoenix-reveal-child
                        >
                            <span className="step-number">{step.number}</span>
                            <div className="step-line" />
                            <h3>{step.title}</h3>
                            <p>{step.description}</p>
                        </AnimatedCard>
                    ))}
                </div>
            </section>

            {/* WHY PHOENIX */}

            {/* WHY PHOENIX */}
            <section className="benefits-section" data-phoenix-reveal>
                <div className="section-heading">
                    <span className="section-eyebrow" data-phoenix-reveal-child>
                        THE PHOENIX DIFFERENCE
                    </span>

                    <h2 data-phoenix-reveal-child>
                        More Than Just Exam Practice
                    </h2>

                    <p data-phoenix-reveal-child>
                        A connected learning environment designed to support
                        your entire academic preparation journey.
                    </p>
                </div>

                <div className="benefits-grid">
                    {benefits.map((benefit) => (
                        <AnimatedCard
                            className="benefit-card"
                            key={benefit.title}
                            data-phoenix-reveal-child
                        >
                            <span className="benefit-icon">{benefit.icon}</span>
                            <h3>{benefit.title}</h3>
                            <p>{benefit.description}</p>
                        </AnimatedCard>
                    ))}
                </div>
            </section>


            {/* FINAL CALL TO ACTION */}

            {/* FINAL CALL TO ACTION */}
            <section className="final-cta" data-phoenix-reveal>
                <div>
                    <span
                        className="section-eyebrow"
                        data-phoenix-reveal-child
                    >
                        YOUR NEXT CHAPTER STARTS HERE
                    </span>

                    <h2 data-phoenix-reveal-child>
                        Ready to Take Your Learning Further?
                    </h2>

                    <p data-phoenix-reveal-child>
                        Join Phoenix Tutelage and take control of your
                        examination preparation.
                    </p>
                </div>

                <div data-phoenix-reveal-child>
                    <AnimatedLink href="/signup" className="hero-primary-button">
                        Join Phoenix <span>→</span>
                    </AnimatedLink>
                </div>
            </section>


            {/* FOOTER */}
            <footer className="site-footer">
                <div className="footer-brand">
                    <strong>PHOENIX</strong>
                    <span>Tutelage</span>
                    <p>Arena for Building Academic Warlords.</p>
                </div>

                <div className="footer-links">
                    <div>
                        <h3>Explore</h3>
                        <Link href="/about">About Phoenix</Link>
                        <Link href="/explore">Learning</Link>
                        <Link href="/resources">Resources</Link>
                    </div>

                    <div>
                        <h3>Support</h3>
                        <Link href="/help">Help & Support</Link>
                        <Link href="/contact">Contact Us</Link>
                    </div>

                    <div>
                        <h3>Account</h3>
                        <Link href="/login">Login</Link>
                        <Link href="/signup">Create Account</Link>
                    </div>
                </div>

                <div className="footer-bottom">
                    © {new Date().getFullYear()} Phoenix Tutelage. All rights reserved.
                </div>
            </footer>

        </main>
    );
}
