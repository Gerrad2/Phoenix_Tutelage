import Link from "next/link";

const features = [
    {
        icon: "📚",
        title: "WAEC Past Questions",
        description:
            "Practise with past examination questions and become familiar with the structure and style of WAEC assessments.",
    },
    {
        icon: "💻",
        title: "CBT Practice",
        description:
            "Test your knowledge with computer-based practice sessions and improve your confidence when answering questions.",
    },
    {
        icon: "🎥",
        title: "Video Lessons",
        description:
            "Revisit difficult topics through educational lessons that make important concepts easier to understand.",
    },
    {
        icon: "📊",
        title: "Performance Tracking",
        description:
            "Review your practice results, identify areas that need more attention and monitor your learning progress.",
    },
    {
        icon: "🎯",
        title: "Subject Revision",
        description:
            "Organise your revision around your registered subjects and strengthen your understanding of key topics.",
    },
    {
        icon: "✦",
        title: "Ask Pheo AI",
        description:
            "Get assistance with difficult concepts, explanations and academic questions while studying.",
    },
];

const subjects = [
    "English Language",
    "Mathematics",
    "Biology",
    "Chemistry",
    "Physics",
    "Agricultural Science",
    "Economics",
    "Government",
    "Literature in English",
    "Commerce",
    "Accounting",
    "Geography",
    "Further Mathematics",
    "Computer Studies",
    "Civic Education",
];

const preparationSteps = [
    {
        number: "01",
        title: "Understand Your Subjects",
        description:
            "Know the subjects you are registered for and understand the topics and requirements for each one.",
    },
    {
        number: "02",
        title: "Build Strong Foundations",
        description:
            "Study important concepts, revisit challenging topics and strengthen your understanding across subjects.",
    },
    {
        number: "03",
        title: "Practise and Improve",
        description:
            "Attempt past questions, review your mistakes and use regular practice to measure your progress.",
    },
];

export default function WaecPage() {
    return (
        <main className="waec-page">

            {/* HERO */}

            <section className="waec-hero">
                <div className="waec-hero-content">

                    <span className="waec-eyebrow">
                        PHOENIX EXAMINATION CENTRE
                    </span>

                    <h1>
                        Build Your Foundation.
                        <span> Prepare for Excellence.</span>
                    </h1>

                    <p>
                        Prepare for your WAEC examinations with structured
                        revision, past questions, video lessons and
                        examination-style practice designed to support your
                        academic journey.
                    </p>

                    <div className="waec-hero-actions">
                        <Link href="/signup" className="primary-button">
                            Start Preparing <span>→</span>
                        </Link>

                        <Link
                            href="#waec-subjects"
                            className="secondary-button"
                        >
                            Explore Subjects
                        </Link>
                    </div>

                    <div className="waec-tags">
                        <span>WAEC / WASSCE</span>
                        <span>Subject Revision</span>
                        <span>Past Questions</span>
                    </div>

                </div>

                <div className="waec-hero-visual">
                    <div className="waec-visual-card">

                        <span>YOUR ACADEMIC JOURNEY</span>

                        <div className="waec-symbol">✦</div>

                        <h2>
                            Learn.
                            <span> Practise.</span>
                            <br />
                            Progress.
                        </h2>

                        <p>
                            Every topic understood and every question
                            attempted is another step towards your goals.
                        </p>

                        <div className="waec-visual-footer">
                            <span>PHOENIX TUTELAGE</span>
                            <span>WAEC / WASSCE</span>
                        </div>

                    </div>
                </div>
            </section>

            {/* INTRODUCTION */}

            <section className="waec-intro">
                <div className="section-container">

                    <span className="section-eyebrow">
                        PREPARE WITH PURPOSE
                    </span>

                    <h2>
                        Your WAEC Preparation,
                        <span> Organised in One Place.</span>
                    </h2>

                    <p>
                        Preparing for WAEC requires understanding, consistency
                        and regular practice. Phoenix brings useful learning
                        resources and practice tools together to help you
                        approach your examinations with better preparation.
                    </p>

                </div>
            </section>

            {/* FEATURES */}

            <section className="waec-features">
                <div className="section-container">

                    <div className="section-heading section-heading-centered">

                        <span className="section-eyebrow">
                            THE PHOENIX ADVANTAGE
                        </span>

                        <h2>
                            Everything You Need
                            <span> to Keep Learning.</span>
                        </h2>

                        <p>
                            Build a consistent study routine with learning
                            resources and practice tools designed to support
                            your preparation.
                        </p>

                    </div>

                    <div className="waec-feature-grid">
                        {features.map((feature) => (
                            <article
                                className="waec-feature-card"
                                key={feature.title}
                            >
                                <div className="waec-feature-icon">
                                    {feature.icon}
                                </div>

                                <h3>{feature.title}</h3>

                                <p>{feature.description}</p>
                            </article>
                        ))}
                    </div>

                </div>
            </section>

            {/* SUBJECTS */}

            <section id="waec-subjects" className="waec-subjects">
                <div className="section-container">

                    <div className="waec-subjects-content">

                        <div className="waec-subjects-heading">

                            <span className="section-eyebrow">
                                YOUR LEARNING STARTS HERE
                            </span>

                            <h2>
                                Explore Your
                                <span> Subjects.</span>
                            </h2>

                            <p>
                                Build your understanding across the subjects
                                that form part of your academic preparation.
                                Your actual subject combination will depend
                                on your examination registration.
                            </p>

                            <Link
                                href="/signup"
                                className="text-link"
                            >
                                Begin Your Preparation <span>→</span>
                            </Link>

                        </div>

                        <div className="waec-subject-list">
                            {subjects.map((subject, index) => (
                                <div
                                    className="waec-subject-item"
                                    key={subject}
                                >
                                    <span>
                                        {String(index + 1).padStart(2, "0")}
                                    </span>

                                    <strong>{subject}</strong>

                                    <span className="waec-subject-arrow">
                                        ↗
                                    </span>
                                </div>
                            ))}
                        </div>

                    </div>

                </div>
            </section>

            {/* PREPARATION GUIDE */}

            <section className="waec-guide">
                <div className="section-container">

                    <div className="section-heading section-heading-centered">

                        <span className="section-eyebrow">
                            YOUR PREPARATION GUIDE
                        </span>

                        <h2>
                            Make Every
                            <span> Study Session Count.</span>
                        </h2>

                        <p>
                            Give your preparation direction through a simple,
                            consistent learning approach.
                        </p>

                    </div>

                    <div className="waec-guide-grid">
                        {preparationSteps.map((step) => (
                            <article key={step.number}>

                                <span>{step.number}</span>

                                <h3>{step.title}</h3>

                                <p>{step.description}</p>

                            </article>
                        ))}
                    </div>

                </div>
            </section>

            {/* FINAL CTA */}

            <section className="waec-final-cta">
                <div className="section-container">

                    <span className="section-eyebrow">
                        YOUR FUTURE IS WORTH PREPARING FOR
                    </span>

                    <h2>
                        Start Building
                        <span> Your Academic Confidence.</span>
                    </h2>

                    <p>
                        Take your learning seriously, practise consistently
                        and give yourself the opportunity to improve every
                        day with Phoenix Tutelage.
                    </p>

                    <Link href="/signup" className="primary-button">
                        Join Phoenix Tutelage <span>→</span>
                    </Link>

                    <span className="waec-motto">
                        Arena for Building Academic Warlords.
                    </span>

                </div>
            </section>

        </main>
    );
}