import Link from "next/link";

const preparationFeatures = [
    {
        icon: "📚",
        title: "JAMB Past Questions",
        description:
            "Practise with examination-style questions and strengthen your understanding of important topics.",
    },
    {
        icon: "💻",
        title: "CBT Practice",
        description:
            "Get familiar with computer-based examinations through structured practice sessions.",
    },
    {
        icon: "🎥",
        title: "Video Lessons",
        description:
            "Understand challenging topics through guided explanations and visual learning.",
    },
    {
        icon: "📊",
        title: "Performance Tracking",
        description:
            "Monitor your learning progress and identify subjects and topics that need more attention.",
    },
    {
        icon: "⚡",
        title: "Daily Challenges",
        description:
            "Keep your preparation active with regular questions and learning challenges.",
    },
    {
        icon: "✦",
        title: "Ask Pheo AI",
        description:
            "Get assistance understanding difficult concepts and exploring academic topics.",
    },
];

const subjects = [
    "English Language",
    "Mathematics",
    "Physics",
    "Chemistry",
    "Biology",
    "Government",
    "Literature in English",
    "Economics",
    "Commerce",
    "Accounting",
    "Geography",
    "Agricultural Science",
];

export default function JambPage() {
    return (
        <main className="jamb-page">

            {/* HERO SECTION */}

            <section className="jamb-hero">
                <div className="jamb-hero-content">

                    <span className="jamb-eyebrow">
                        PHOENIX EXAMINATION CENTRE
                    </span>

                    <h1>
                        Prepare for
                        <span> JAMB / UTME.</span>
                        <br />
                        Prepare for Your Future.
                    </h1>

                    <p>
                        Take control of your university admission preparation.
                        Practise questions, understand difficult topics,
                        improve your knowledge and prepare with purpose.
                    </p>

                    <div className="jamb-hero-actions">
                        <Link href="/signup" className="primary-button">
                            Start Preparing
                            <span>→</span>
                        </Link>

                        <Link
                            href="#preparation"
                            className="secondary-button"
                        >
                            Explore Features
                        </Link>
                    </div>

                    <div className="jamb-hero-tags">
                        <span>Past Questions</span>
                        <span>CBT Practice</span>
                        <span>Video Lessons</span>
                    </div>

                </div>

                <div className="jamb-hero-visual">
                    <div className="jamb-visual-card">

                        <span className="jamb-visual-label">
                            YOUR NEXT ACADEMIC MILESTONE
                        </span>

                        <div className="jamb-visual-symbol">
                            ✦
                        </div>

                        <h2>
                            Learn.
                            <span> Practise.</span>
                            <br />
                            Progress.
                        </h2>

                        <p>
                            Every learning session is another step
                            towards your academic goals.
                        </p>

                        <div className="jamb-visual-footer">
                            <span>PHOENIX TUTELAGE</span>
                            <span>JAMB / UTME</span>
                        </div>

                    </div>
                </div>
            </section>


            {/* INTRODUCTION */}

            <section className="jamb-intro">
                <div className="section-container">

                    <span className="section-eyebrow">
                        YOUR ADMISSION JOURNEY
                    </span>

                    <h2>
                        Your Preparation Deserves
                        <span> the Right Environment.</span>
                    </h2>

                    <p>
                        Preparing for JAMB requires consistency, understanding
                        and regular practice. Phoenix brings essential learning
                        experiences together to help you organise your
                        preparation and work towards your university admission
                        goals.
                    </p>

                </div>
            </section>


            {/* PREPARATION FEATURES */}

            <section
                id="preparation"
                className="jamb-preparation"
            >
                <div className="section-container">

                    <div className="section-heading section-heading-centered">

                        <span className="section-eyebrow">
                            THE PHOENIX EXPERIENCE
                        </span>

                        <h2>
                            Everything You Need
                            <span> to Prepare Better.</span>
                        </h2>

                        <p>
                            Explore learning experiences designed to support
                            different parts of your examination preparation.
                        </p>

                    </div>

                    <div className="jamb-feature-grid">

                        {preparationFeatures.map((feature) => (
                            <article
                                className="jamb-feature-card"
                                key={feature.title}
                            >
                                <div className="jamb-feature-icon">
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

            <section className="jamb-subjects">
                <div className="section-container">

                    <div className="jamb-subjects-content">

                        <div>
                            <span className="section-eyebrow">
                                YOUR SUBJECTS
                            </span>

                            <h2>
                                Build Your Knowledge
                                <span> Across Your Subjects.</span>
                            </h2>

                            <p>
                                Explore subject-based learning and practise
                                across the subjects relevant to your
                                examination combination.
                            </p>

                            <Link
                                href="/signup"
                                className="primary-button"
                            >
                                Explore Subject Practice
                                <span>→</span>
                            </Link>
                        </div>

                        <div className="jamb-subject-list">

                            {subjects.map((subject, index) => (
                                <div
                                    className="jamb-subject-item"
                                    key={subject}
                                >
                                    <span>
                                        {String(index + 1).padStart(2, "0")}
                                    </span>

                                    <strong>{subject}</strong>

                                    <span className="jamb-subject-arrow">
                                        →
                                    </span>
                                </div>
                            ))}

                        </div>

                    </div>

                </div>
            </section>


            {/* STUDY APPROACH */}

            <section className="jamb-approach">
                <div className="section-container">

                    <div className="section-heading section-heading-centered">

                        <span className="section-eyebrow">
                            A BETTER WAY TO PREPARE
                        </span>

                        <h2>
                            Make Every Study Session
                            <span> Count.</span>
                        </h2>

                        <p>
                            Build a consistent preparation routine with
                            learning, practice and reflection.
                        </p>

                    </div>

                    <div className="jamb-approach-grid">

                        <article>
                            <span>01</span>
                            <h3>Understand</h3>
                            <p>
                                Learn concepts and strengthen your
                                understanding of important topics.
                            </p>
                        </article>

                        <article>
                            <span>02</span>
                            <h3>Practise</h3>
                            <p>
                                Test your knowledge through questions
                                and examination-style practice.
                            </p>
                        </article>

                        <article>
                            <span>03</span>
                            <h3>Improve</h3>
                            <p>
                                Review your performance and focus on
                                areas where you need more practice.
                            </p>
                        </article>

                    </div>

                </div>
            </section>


            {/* FINAL CTA */}

            <section className="jamb-final-cta">
                <div className="section-container">

                    <span className="section-eyebrow">
                        YOUR JOURNEY STARTS HERE
                    </span>

                    <h2>
                        Take the Next Step
                        <span> Towards Your Future.</span>
                    </h2>

                    <p>
                        Start building a more organised and purposeful
                        examination preparation experience with Phoenix.
                    </p>

                    <Link
                        href="/signup"
                        className="primary-button"
                    >
                        Create Your Phoenix Account
                        <span>→</span>
                    </Link>

                    <span className="jamb-cta-motto">
                        Arena for Building Academic Warlords.
                    </span>

                </div>
            </section>

        </main>
    );
}