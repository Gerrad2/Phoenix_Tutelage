import Link from "next/link";

const features = [
    {
        icon: "📚",
        title: "University Past Questions",
        description:
            "Practise with institution-specific screening questions and become familiar with common examination patterns.",
    },
    {
        icon: "💻",
        title: "CBT Simulations",
        description:
            "Experience timed computer-based practice and improve your confidence with examination-style sessions.",
    },
    {
        icon: "🎯",
        title: "Subject Revision",
        description:
            "Strengthen your understanding of important subjects and revise topics relevant to your screening examination.",
    },
    {
        icon: "📊",
        title: "Performance Analysis",
        description:
            "Review your practice results, identify knowledge gaps and monitor your progress.",
    },
    {
        icon: "⚡",
        title: "Timed Challenges",
        description:
            "Practise answering questions within a limited time and develop better examination habits.",
    },
    {
        icon: "✦",
        title: "Ask Pheo AI",
        description:
            "Get help understanding difficult concepts and clarifying academic questions.",
    },
];

const preparationSteps = [
    {
        number: "01",
        title: "Know Your Institution",
        description:
            "Understand the screening requirements and subjects specified by your chosen university.",
    },
    {
        number: "02",
        title: "Strengthen Your Knowledge",
        description:
            "Revise relevant subjects, revisit important topics and improve your understanding.",
    },
    {
        number: "03",
        title: "Practise Consistently",
        description:
            "Use timed questions and practice sessions to assess your readiness.",
    },
];

export default function PostUtmePage() {
    return (
        <main className="post-utme-page">

            {/* HERO */}

            <section className="post-utme-hero">
                <div className="post-utme-hero-content">

                    <span className="post-utme-eyebrow">
                        PHOENIX EXAMINATION CENTRE
                    </span>

                    <h1>
                        Your University
                        <span> Admission Journey </span>
                        Starts Here.
                    </h1>

                    <p>
                        Prepare for your university screening examination
                        with focused revision, examination-style practice
                        and learning tools designed to help you move forward
                        with confidence.
                    </p>

                    <div className="post-utme-hero-actions">
                        <Link href="/signup" className="primary-button">
                            Start Preparing
                            <span>→</span>
                        </Link>

                        <Link
                            href="#post-utme-preparation"
                            className="secondary-button"
                        >
                            Explore Preparation
                        </Link>
                    </div>

                    <div className="post-utme-tags">
                        <span>University Screening</span>
                        <span>CBT Practice</span>
                        <span>Subject Revision</span>
                    </div>

                </div>

                <div className="post-utme-hero-visual">
                    <div className="post-utme-visual-card">

                        <span>THE NEXT ACADEMIC CHAPTER</span>

                        <div className="post-utme-symbol">✦</div>

                        <h2>
                            One Step
                            <span> Closer.</span>
                        </h2>

                        <p>
                            Prepare with purpose. Practise with consistency.
                            Keep moving towards your university goals.
                        </p>

                        <div className="post-utme-visual-footer">
                            <span>PHOENIX TUTELAGE</span>
                            <span>POST-UTME</span>
                        </div>

                    </div>
                </div>

            </section>


            {/* INTRODUCTION */}

            <section className="post-utme-intro">
                <div className="section-container">

                    <span className="section-eyebrow">
                        BEYOND JAMB
                    </span>

                    <h2>
                        The Next Step Towards
                        <span> University Admission.</span>
                    </h2>

                    <p>
                        Your university screening examination is another
                        important stage of your admission journey. Phoenix
                        provides a structured environment for revising
                        relevant subjects, practising questions and
                        strengthening your academic preparation.
                    </p>

                </div>
            </section>


            {/* FEATURES */}

            <section
                id="post-utme-preparation"
                className="post-utme-features"
            >
                <div className="section-container">

                    <div className="section-heading section-heading-centered">

                        <span className="section-eyebrow">
                            PREPARE WITH PHOENIX
                        </span>

                        <h2>
                            Your Preparation,
                            <span> Better Organised.</span>
                        </h2>

                        <p>
                            Bring your revision and practice activities
                            together in one learning environment.
                        </p>

                    </div>

                    <div className="post-utme-feature-grid">

                        {features.map((feature) => (
                            <article
                                className="post-utme-feature-card"
                                key={feature.title}
                            >
                                <div className="post-utme-feature-icon">
                                    {feature.icon}
                                </div>

                                <h3>{feature.title}</h3>

                                <p>{feature.description}</p>
                            </article>
                        ))}

                    </div>

                </div>
            </section>


            {/* PREPARATION GUIDE */}

            <section className="post-utme-guide">
                <div className="section-container">

                    <div className="section-heading section-heading-centered">

                        <span className="section-eyebrow">
                            YOUR PREPARATION GUIDE
                        </span>

                        <h2>
                            Prepare With
                            <span> Direction.</span>
                        </h2>

                        <p>
                            Give your preparation structure through
                            these three important steps.
                        </p>

                    </div>

                    <div className="post-utme-guide-grid">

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

            <section className="post-utme-final-cta">
                <div className="section-container">

                    <span className="section-eyebrow">
                        YOUR NEXT CHAPTER AWAITS
                    </span>

                    <h2>
                        Keep Moving
                        <span> Towards Your University Goals.</span>
                    </h2>

                    <p>
                        Make your preparation count. Start learning,
                        practising and building the confidence to take
                        your next academic step.
                    </p>

                    <Link href="/signup" className="primary-button">
                        Join Phoenix Tutelage
                        <span>→</span>
                    </Link>

                    <span className="post-utme-motto">
                        Arena for Building Academic Warlords.
                    </span>

                </div>
            </section>

        </main>
    );
}