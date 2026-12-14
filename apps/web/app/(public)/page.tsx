import Image from "next/image";
import PhoenixAnimations from "../components/phoenix-animations";

import AnimatedFeatureIcon from "../components/animated-feature-icon";
import AnimatedCard from "../components/animated-card";
import AnimatedLink from "../components/animated-link";
import AnimatedImage from "../components/animated-image";
import AnimatedPanel from "../components/animated-panel";
import AnimatedBadge from "../components/animated-badge";
import AnimatedTooltip from "../components/animated-tooltip";
import FlipCard from "../components/flip-card";
import ContactForm from "../components/contact-form";

/* =========================================
   PHOENIX TUTELAGE
   COMPLETE PUBLIC HOMEPAGE
========================================= */

const examinations = [
    {
        number: "01",
        title: "JAMB / UTME",
        description:
            "Your gateway to university, polytechnic and college admission in Nigeria.",
        tag: "University Admission",
        href: "/examinations/jamb",

        overview:
            "The Unified Tertiary Matriculation Examination (UTME) is conducted by the Joint Admissions and Matriculation Board (JAMB). It is used to assess candidates seeking admission into Nigerian tertiary institutions.",

        audience:
            "Students seeking admission into universities, polytechnics, colleges of education and other participating tertiary institutions.",

        format:
            "The UTME is computer-based. Candidates take Use of English and three other subjects selected according to their intended course of study. The 2026 examination structure contains 180 multiple-choice questions and lasts two hours.",

        important: [
            "Use of English is compulsory.",
            "Your other three subjects must match your intended course.",
            "Check the official JAMB brochure for course requirements.",
            "Your admission also depends on the institution's admission requirements.",
        ],

        phoenixSupport: [
            "JAMB past-question practice.",
            "Timed CBT simulations.",
            "Subject-based learning and revision.",
            "Performance tracking and progress monitoring.",
        ],
    },

    {
        number: "02",
        title: "POST-UTME",
        description:
            "Prepare for the screening process used by universities and other tertiary institutions.",

        tag: "University Screening",
        href: "/examinations/post-utme",

        overview:
            "Post-UTME is an institution-led admission screening process used by some tertiary institutions to assess candidates who have applied for admission after taking the JAMB UTME.",

        audience:
            "Candidates who have taken JAMB UTME and are applying for admission into institutions that conduct Post-UTME or other admission screening exercises.",

        format:
            "The screening format depends on the institution. It may involve a computer-based test, an examination, online screening, document verification or other assessment methods.",

        important: [
            "Every institution sets its own screening requirements.",
            "Eligibility may depend on your JAMB score and chosen course.",
            "O'Level results and subject requirements are important.",
            "Always check the institution's official admission portal.",
            "Pay attention to application deadlines and screening instructions.",
        ],

        phoenixSupport: [
            "Institution-focused screening practice.",
            "Relevant subject revision.",
            "Timed examination simulations.",
            "Practice questions and performance tracking.",
        ],
    },

    {
        number: "03",
        title: "WAEC / WASSCE",
        description:
            "Build the knowledge and confidence needed for your secondary school certification examination.",

        tag: "Secondary Education",
        href: "/examinations/waec",

        overview:
            "The West African Senior School Certificate Examination (WASSCE) is conducted by the West African Examinations Council (WAEC). It assesses students' knowledge and understanding of subjects studied at the secondary school level.",

        audience:
            "Secondary school students preparing for their school examinations, as well as eligible private candidates seeking the WASSCE certificate.",

        format:
            "WASSCE assessments can include written theory papers, objective questions and practical examinations, depending on the subject. The examination arrangements and timetable depend on the candidate category.",

        important: [
            "Choose subjects relevant to your academic goals.",
            "English Language and Mathematics are important core subjects.",
            "Understand the syllabus for every registered subject.",
            "Prepare for both theory and objective questions where applicable.",
            "School and private candidates may have different registration arrangements.",
        ],

        phoenixSupport: [
            "WAEC past-question practice.",
            "Subject-by-subject revision.",
            "Theory and objective question practice.",
            "Learning resources and progress tracking.",
        ],
    },
];

const learningServices = [
    {
        number: "01",
        title: "Past Questions",
        description:
            "Practise with examination-style questions and strengthen your understanding of important topics.",
        icon: "📚",
        href: "#past-questions",
    },
    {
        number: "02",
        title: "Video Lessons",
        description:
            "Make difficult topics easier to understand through guided lessons and visual explanations.",
        icon: "▶",
        href: "#video-lessons",
    },
    {
        number: "03",
        title: "Study Resources",
        description:
            "Access useful learning materials to support your preparation and revision.",
        icon: "📖",
        href: "#study-resources",
    },
    {
        number: "04",
        title: "CBT Practice",
        description:
            "Experience computer-based examination practice and become more familiar with the exam format.",
        icon: "💻",
        href: "#cbt-practice",
    },
];

const studentTools = [
    {
        title: "Daily Challenge",
        description:
            "Test your knowledge with fresh daily questions and keep your learning active.",
        icon: "⚡",
    },
    {
        title: "Study Timer",
        description:
            "Organise your study sessions and make room for productive breaks.",
        icon: "⏱",
    },
    {
        title: "Study Planner",
        description:
            "Keep your subjects, learning goals and study activities organised.",
        icon: "🗓",
    },
    {
        title: "Ask Pheo AI",
        description:
            "Get learning support and help understanding challenging academic topics.",
        icon: "✦",
    },
];

const benefits = [
    {
        number: "01",
        title: "Learn with direction",
        description:
            "Follow a more organised learning experience built around your examination goals.",
    },
    {
        number: "02",
        title: "Practise with purpose",
        description:
            "Improve your understanding through regular questions and examination practice.",
    },
    {
        number: "03",
        title: "Track your progress",
        description:
            "Build awareness of your learning activities and identify areas that need more attention.",
    },
    {
        number: "04",
        title: "Grow together",
        description:
            "Connect with a learning community and make your academic journey more engaging.",
    },
];

const faqs = [
    {
        question: "What is Phoenix Tutelage?",
        answer:
            "Phoenix Tutelage is an educational platform designed to support students preparing for examinations such as JAMB, Post-UTME and WAEC. It brings learning resources, practice questions and study tools together in one place.",
    },
    {
        question: "Who can use Phoenix?",
        answer:
            "Phoenix is designed for students preparing for major secondary-school and university entrance examinations, including JAMB, Post-UTME and WAEC.",
    },
    {
        question: "Can I practise examination questions?",
        answer:
            "Yes. Phoenix is being developed to provide examination practice and CBT-style learning experiences that help students prepare.",
    },
    {
        question: "Does Phoenix provide video lessons?",
        answer:
            "The platform includes a dedicated learning area for video lessons and other educational resources.",
    },
    {
        question: "How do I get started?",
        answer:
            "Create an account using the Sign Up button. Once registration is complete, you can access the student learning environment.",
    },
    {
        question: "How can I contact the Phoenix team?",
        answer:
            "You can use the Contact Us section on this page to find the appropriate enquiry category and get in touch when the contact channels are available.",
    },
];

function SectionHeading({
    eyebrow,
    title,
    description,
    centered = false,
}: {
    eyebrow: string;
    title: string;
    description: string;
    centered?: boolean;
}) {
    return (
        <div className={`section-heading ${centered ? "section-heading-centered" : ""}`}>
            <span className="section-eyebrow">{eyebrow}</span>

            <h2>{title}</h2>

            <p>{description}</p>
        </div>
    );
}

function ArrowIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
        >
            <path
                d="M5 12H19M12 5L19 12L12 19"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export default function HomePage() {
    return (
        <>
            <PhoenixAnimations />

            <main id="home" className="phoenix-homepage">

                {/* HERO SECTION */}

                <section className="hero-section">
                    <div className="hero-background-glow" />

                    <div className="hero-container">

                        <div className="hero-content">

                            <span className="hero-eyebrow">
                                THE FUTURE OF SMARTER LEARNING
                            </span>

                            <h1>
                                Your Academic
                                <span> Journey Starts </span>
                                Here.
                            </h1>

                            <p className="hero-description">
                                One platform. Countless opportunities.
                                Prepare for your examinations, strengthen
                                your knowledge and take control of your
                                academic journey with Phoenix Tutelage.
                            </p>

                            <div className="hero-actions">
                                <AnimatedLink href="/signup" className="primary-button">
                                    Get Started
                                    <ArrowIcon />
                                </AnimatedLink>

                                <AnimatedLink
                                    href="#examinations"
                                    className="secondary-button"
                                >
                                    Explore Learning
                                </AnimatedLink>
                            </div>

                            <div className="hero-trust">
                                <span>JAMB / UTME</span>
                                <span>POST-UTME</span>
                                <span>WAEC / WASSCE</span>
                            </div>

                        </div>

                        <div className="hero-artwork">
                            <AnimatedImage className="hero-image-wrapper">
                                <Image
                                    src="/images/phoenix-hero.png"
                                    alt="Phoenix Tutelage learning experience"
                                    width={700}
                                    height={650}
                                    priority
                                    className="hero-image"
                                />
                            </AnimatedImage>
                        </div>

                    </div>
                </section>

                {/* EXAMINATION CENTRE */}

                <section
                    id="examinations"
                    className="examination-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="YOUR EXAMINATION CENTRE"
                            title="Prepare for What Comes Next."
                            description="Find the learning support you need for your next academic milestone."
                            centered
                        />

                        <div className="examination-grid">

                            {examinations.map((exam) => (
                                <AnimatedCard
                                    className="examination-card"
                                    key={exam.number}
                                >
                                    <FlipCard
                                        label={`${exam.title} examination information`}
                                        frontClassName="examination-flip-front"
                                        backClassName="examination-flip-back"
                                        front={
                                            <>
                                                <span className="exam-number">
                                                    {exam.number}
                                                </span>

                                                <AnimatedBadge className="exam-tag">
                                                    {exam.tag}
                                                </AnimatedBadge>

                                                <h3>{exam.title}</h3>

                                                <p>{exam.description}</p>

                                                <span className="flip-card-hint">
                                                    Hover or click to learn more
                                                    <span className="flip-card-hint-icon">
                                                        ⬆
                                                    </span>
                                                    <ArrowIcon />
                                                </span>
                                            </>
                                        }
                                        back={
                                            <>
                                                <span className="flip-back-eyebrow">
                                                    EXAMINATION GUIDE
                                                </span>

                                                <h3>{exam.title}</h3>

                                                <div className="flip-info-section">
                                                    <h4>Overview</h4>
                                                    <p>{exam.overview}</p>
                                                </div>

                                                <div className="flip-info-section">
                                                    <h4>Who Should Take It?</h4>
                                                    <p>{exam.audience}</p>
                                                </div>

                                                <div className="flip-info-section">
                                                    <h4>Examination Format</h4>
                                                    <p>{exam.format}</p>
                                                </div>

                                                <div className="flip-info-section">
                                                    <h4>Important Information</h4>

                                                    <ul>
                                                        {exam.important.map((item) => (
                                                            <li key={item}>{item}</li>
                                                        ))}
                                                    </ul>
                                                </div>

                                                <div className="flip-info-section">
                                                    <h4>How Phoenix Helps</h4>

                                                    <ul>
                                                        {exam.phoenixSupport.map((item) => (
                                                            <li key={item}>{item}</li>
                                                        ))}
                                                    </ul>
                                                </div>

                                                <AnimatedLink
                                                    href={exam.href}
                                                    className="text-link"
                                                >
                                                    Explore Examination
                                                    <ArrowIcon />
                                                </AnimatedLink>
                                            </>
                                        }
                                    />
                                </AnimatedCard>
                            ))}

                        </div>
                    </div>
                </section>

                {/* CBT PRACTICE */}

                <section
                    id="cbt-practice"
                    className="cbt-section"
                    data-phoenix-reveal
                >
                    <div className="section-container cbt-container">

                        <div className="cbt-content">

                            <span className="section-eyebrow">
                                EXAMINATION SIMULATION
                            </span>

                            <h2>
                                Practice Today.
                                <span> Prepare for Tomorrow.</span>
                            </h2>

                            <p>
                                Get familiar with computer-based examinations
                                through structured practice. Improve your
                                confidence, understand question formats and
                                prepare with purpose.
                            </p>

                            <ul className="cbt-benefits">
                                <li>Examination-style practice</li>
                                <li>Timed practice sessions</li>
                                <li>Review and improve your understanding</li>
                            </ul>

                            <AnimatedLink href="/signup" className="primary-button">
                                Explore CBT Practice
                                <ArrowIcon />
                            </AnimatedLink>

                        </div>

                        <div className="cbt-visual">
                            <AnimatedPanel className="cbt-preview-card">

                                <div className="cbt-preview-header">
                                    <span>PHOENIX CBT</span>

                                    <AnimatedBadge className="cbt-status">
                                        PRACTICE MODE
                                    </AnimatedBadge>
                                </div>

                                <div className="cbt-preview-body">
                                    <span className="cbt-question-label">
                                        SAMPLE QUESTION
                                    </span>

                                    <h3>
                                        Test your understanding and build
                                        confidence through practice.
                                    </h3>

                                    <div className="cbt-option">
                                        <span>A</span>
                                        Select an answer
                                    </div>

                                    <div className="cbt-option">
                                        <span>B</span>
                                        Select an answer
                                    </div>

                                    <div className="cbt-option">
                                        <span>C</span>
                                        Select an answer
                                    </div>

                                    <div className="cbt-option">
                                        <span>D</span>
                                        Select an answer
                                    </div>
                                </div>

                                <div className="cbt-preview-footer">
                                    <span>Practice at your pace</span>
                                    <span>PHOENIX</span>
                                </div>

                            </AnimatedPanel>
                        </div>

                    </div>
                </section>

                {/* LEARNING SERVICES */}

                <section
                    id="learning-services"
                    className="learning-services-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="LEARNING SERVICES"
                            title="Everything You Need to Learn Better."
                            description="Explore the learning services designed to support your academic preparation."
                            centered
                        />

                        <div className="learning-services-grid">

                            {learningServices.map((service) => (
                                <AnimatedCard
                                    className="learning-service-card"
                                    key={service.number}
                                >
                                    <span className="service-number">
                                        {service.number}
                                    </span>

                                    <AnimatedFeatureIcon>
                                        <span className="service-icon">
                                            {service.icon}
                                        </span>
                                    </AnimatedFeatureIcon>

                                    <h3>{service.title}</h3>

                                    <p>{service.description}</p>

                                    <AnimatedLink
                                        href={service.href}
                                        className="text-link"
                                    >
                                        Explore Service
                                        <ArrowIcon />
                                    </AnimatedLink>
                                </AnimatedCard>
                            ))}

                        </div>
                    </div>
                </section>

                {/* PAST QUESTIONS */}

                <section
                    id="past-questions"
                    className="past-questions-section"
                    data-phoenix-reveal
                >
                    <div className="section-container split-section">

                        <div className="split-content">

                            <span className="section-eyebrow">
                                PRACTISE WITH PURPOSE
                            </span>

                            <h2>
                                Every Question Is
                                <span> an Opportunity to Improve.</span>
                            </h2>

                            <p>
                                Strengthen your understanding with examination
                                practice. Work through questions, learn from
                                your mistakes and identify topics that need
                                more attention.
                            </p>

                            <AnimatedLink href="/signup" className="primary-button">
                                Explore Past Questions
                                <ArrowIcon />
                            </AnimatedLink>

                        </div>

                        <div className="split-visual past-questions-visual">
                            <AnimatedPanel className="resource-preview">
                                <AnimatedFeatureIcon>
                                    <span className="resource-icon">📚</span>
                                </AnimatedFeatureIcon>

                                <span className="resource-label">
                                    YOUR LEARNING LIBRARY
                                </span>

                                <h3>Practise. Review. Improve.</h3>

                                <p>
                                    Make every practice session count.
                                </p>
                            </AnimatedPanel>
                        </div>

                    </div>
                </section>

                {/* VIDEO LESSONS */}

                <section
                    id="video-lessons"
                    className="video-lessons-section"
                    data-phoenix-reveal
                >
                    <div className="section-container split-section reverse">

                        <div className="split-visual video-lessons-visual">
                            <AnimatedPanel className="video-preview">
                                <div className="video-play-button">
                                    ▶
                                </div>

                                <span>LEARN AT YOUR PACE</span>
                            </AnimatedPanel>
                        </div>

                        <div className="split-content">

                            <span className="section-eyebrow">
                                VISUAL LEARNING
                            </span>

                            <h2>
                                Understand More.
                                <span> Learn with Clarity.</span>
                            </h2>

                            <p>
                                Explore a learning experience that brings
                                explanations and visual lessons together
                                to help make challenging topics easier
                                to understand.
                            </p>

                            <AnimatedLink href="/signup" className="primary-button">
                                Explore Video Lessons
                                <ArrowIcon />
                            </AnimatedLink>

                        </div>

                    </div>
                </section>

                {/* STUDY RESOURCES */}

                <section
                    id="study-resources"
                    className="study-resources-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="YOUR LEARNING LIBRARY"
                            title="Resources That Support Your Growth."
                            description="Keep useful learning materials within reach as you work towards your academic goals."
                            centered
                        />

                        <AnimatedPanel className="resources-content">

                            <AnimatedFeatureIcon>
                                <div className="resources-icon">
                                    📖
                                </div>
                            </AnimatedFeatureIcon>

                            <div>
                                <h3>Your next learning resource starts here.</h3>

                                <p>
                                    Discover educational materials and
                                    revision support designed to complement
                                    your preparation.
                                </p>
                            </div>

                            <AnimatedLink href="/signup" className="primary-button">
                                Explore Resources
                                <ArrowIcon />
                            </AnimatedLink>

                        </AnimatedPanel>

                    </div>
                </section>

                {/* LATEST EDUCATION NEWS */}

                <section
                    id="latest-news"
                    className="latest-news-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="STAY INFORMED"
                            title="Latest Education Updates."
                            description="Stay connected with important educational announcements and updates."
                            centered
                        />

                        <AnimatedPanel className="news-placeholder">

                            <AnimatedFeatureIcon>
                                <span className="news-icon">✦</span>
                            </AnimatedFeatureIcon>

                            <h3>Education updates will appear here.</h3>

                            <p>
                                This space is reserved for relevant
                                examination announcements, admission
                                information and educational news.
                            </p>

                        </AnimatedPanel>

                    </div>
                </section>

                {/* STUDENT TOOLS */}

                <section
                    id="student-tools"
                    className="student-tools-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="YOUR STUDY COMPANION"
                            title="Tools to Make Learning Work Better."
                            description="Bring structure, consistency and a little more excitement into your learning routine."
                            centered
                        />

                        <div className="student-tools-grid">

                            {studentTools.map((tool) => (
                                <AnimatedCard
                                    className="student-tool-card"
                                    key={tool.title}
                                >
                                    <AnimatedFeatureIcon>
                                        <div className="tool-icon">
                                            {tool.title === "Ask Pheo AI" ? (
                                                <AnimatedTooltip content="Your AI learning assistant">
                                                    {tool.icon}
                                                </AnimatedTooltip>
                                            ) : (
                                                tool.icon
                                            )}
                                        </div>
                                    </AnimatedFeatureIcon>

                                    <h3>{tool.title}</h3>

                                    <p>{tool.description}</p>

                                    <AnimatedLink
                                        href="/signup"
                                        className="text-link"
                                    >
                                        Get Started
                                        <ArrowIcon />
                                    </AnimatedLink>
                                </AnimatedCard>
                            ))}

                        </div>

                    </div>
                </section>

                {/* COMMUNITY */}

                <section
                    id="community"
                    className="community-section"
                    data-phoenix-reveal
                >
                    <div className="section-container community-container">

                        <div className="community-content">

                            <span className="section-eyebrow">
                                LEARN TOGETHER
                            </span>

                            <h2>
                                Great Minds
                                <span> Grow Together.</span>
                            </h2>

                            <p>
                                Learning does not have to be a lonely
                                journey. Phoenix is building a space where
                                students can connect, share ideas and
                                encourage one another to keep improving.
                            </p>

                            <AnimatedLink href="/signup" className="primary-button">
                                Join the Community
                                <ArrowIcon />
                            </AnimatedLink>

                        </div>

                        <AnimatedPanel className="community-visual">
                            <div className="community-symbol">✦</div>
                            <span>CONNECT</span>
                            <span>LEARN</span>
                            <span>GROW</span>
                        </AnimatedPanel>

                    </div>
                </section>

                {/* ABOUT PHOENIX */}

                <section
                    id="about"
                    className="about-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="ABOUT PHOENIX"
                            title="More Than an Education Platform."
                            description="Phoenix Tutelage is built around a simple belief: every student deserves the opportunity and support to reach their academic potential."
                            centered
                        />

                        <div className="about-intro">
                            <p>
                                We are creating a connected learning
                                environment that brings examination
                                preparation, educational resources,
                                practice and student support together.
                                Our goal is to make learning more organised,
                                accessible and engaging.
                            </p>
                        </div>

                        <div className="about-values-grid">

                            <AnimatedCard className="about-value-card">
                                <span className="value-label">OUR MISSION</span>

                                <h3>Make Learning More Empowering.</h3>

                                <p>
                                    To provide students with accessible
                                    learning tools, useful resources and
                                    supportive experiences that help them
                                    pursue their academic goals.
                                </p>
                            </AnimatedCard>

                            <AnimatedCard className="about-value-card">
                                <span className="value-label">OUR VISION</span>

                                <h3>Build a Smarter Learning Future.</h3>

                                <p>
                                    To become a trusted educational
                                    ecosystem where students can learn,
                                    practise, connect and grow with confidence.
                                </p>
                            </AnimatedCard>

                        </div>

                        <div className="benefits-grid">

                            {benefits.map((benefit) => (
                                <AnimatedCard
                                    className="benefit-card"
                                    key={benefit.number}
                                >
                                    <span>{benefit.number}</span>

                                    <h3>{benefit.title}</h3>

                                    <p>{benefit.description}</p>
                                </AnimatedCard>
                            ))}

                        </div>

                    </div>
                </section>

                {/* CONTACT US */}

                <section
                    id="contact"
                    className="contact-section"
                    data-phoenix-reveal
                >
                    <div className="section-container">

                        <SectionHeading
                            eyebrow="CONTACT PHOENIX"
                            title="We Would Like to Hear From You."
                            description="Whether you have a question, need assistance or want to explore working with Phoenix, this is the place to start."
                            centered
                        />

                        <div className="contact-grid">

                            <AnimatedCard className="contact-card">
                                <AnimatedFeatureIcon>
                                    <span className="contact-card-icon">✉</span>
                                </AnimatedFeatureIcon>

                                <h3>General Enquiries</h3>

                                <p>
                                    Questions about Phoenix and what the
                                    platform offers.
                                </p>

                                <span className="contact-card-label">
                                    GENERAL SUPPORT
                                </span>
                            </AnimatedCard>

                            <AnimatedCard className="contact-card">
                                <AnimatedFeatureIcon>
                                    <span className="contact-card-icon">⚙</span>
                                </AnimatedFeatureIcon>

                                <h3>Technical Support</h3>

                                <p>
                                    Assistance with account access and
                                    platform-related difficulties.
                                </p>

                                <span className="contact-card-label">
                                    TECHNICAL HELP
                                </span>
                            </AnimatedCard>

                            <AnimatedCard className="contact-card">
                                <AnimatedFeatureIcon>
                                    <span className="contact-card-icon">✦</span>
                                </AnimatedFeatureIcon>

                                <h3>Partnership Enquiries</h3>

                                <p>
                                    Interested in collaborating with
                                    Phoenix? We welcome meaningful
                                    opportunities.
                                </p>

                                <AnimatedLink
                                    href="#partnerships"
                                    className="text-link"
                                >
                                    Explore Partnerships
                                    <ArrowIcon />
                                </AnimatedLink>
                            </AnimatedCard>

                            <div className="contact-form-wrapper">
                                <div className="contact-form-heading">
                                    <h3>Send Us a Message</h3>
                                    <p>
                                        Have something to ask? Fill out the form below and
                                        let us know how Phoenix can help.
                                    </p>
                                </div>

                                <ContactForm />
                            </div>

                        </div>

                    </div>
                </section>

                {/* HELP CENTRE */}

                <section
                    id="help-centre"
                    className="help-centre-section"
                    data-phoenix-reveal
                >
                    <div className="section-container help-container">

                        <div className="help-intro">

                            <span className="section-eyebrow">
                                HELP CENTRE
                            </span>

                            <h2>
                                Got Questions?
                                <span> Find Your Answers.</span>
                            </h2>

                            <p>
                                Here are answers to some common questions
                                about Phoenix Tutelage.
                            </p>

                            <AnimatedLink href="/signup" className="text-link">
                                Get Started
                                <ArrowIcon />
                            </AnimatedLink>

                        </div>

                        <div className="faq-list">

                            {faqs.map((faq, index) => (
                                <details
                                    className="faq-item"
                                    key={faq.question}
                                    open={index === 0}
                                >
                                    <summary>
                                        {faq.question}

                                        <span className="faq-toggle">
                                            +
                                        </span>
                                    </summary>

                                    <p>{faq.answer}</p>
                                </details>
                            ))}

                        </div>

                    </div>
                </section>

                {/* PARTNERSHIPS */}

                <section
                    id="partnerships"
                    className="partnerships-section"
                    data-phoenix-reveal
                >
                    <AnimatedPanel className="section-container partnerships-container">

                        <div>
                            <span className="section-eyebrow">
                                GROW WITH PHOENIX
                            </span>

                            <h2>
                                Let's Build
                                <span> Something Meaningful.</span>
                            </h2>

                            <p>
                                We believe in the power of collaboration.
                                Phoenix welcomes opportunities to work
                                with educational organisations, institutions
                                and individuals who share a passion for
                                improving learning.
                            </p>
                        </div>

                        <AnimatedLink href="#contact" className="primary-button">
                            Discuss a Partnership
                            <ArrowIcon />
                        </AnimatedLink>

                    </AnimatedPanel>
                </section>

                {/* FINAL CALL TO ACTION */}

                <section
                    className="final-cta-section"
                    data-phoenix-reveal
                >
                    <div className="section-container final-cta-content">

                        <span className="section-eyebrow">
                            YOUR JOURNEY BEGINS NOW
                        </span>

                        <h2>
                            Your Potential Has
                            <span> No Limits.</span>
                        </h2>

                        <p>
                            Take the next step towards a smarter,
                            more organised and more confident
                            academic journey.
                        </p>

                        <AnimatedLink href="/signup" className="primary-button">
                            Join Phoenix Today
                            <ArrowIcon />
                        </AnimatedLink>

                        <span className="final-cta-motto">
                            Arena for Building Academic Warlords.
                        </span>

                    </div>
                </section>

                {/* FOOTER */}

                <footer className="site-footer">

                    <div className="section-container">

                        <div className="footer-main">

                            <div className="footer-brand">

                                <AnimatedLink href="/" className="footer-logo">
                                    <Image
                                        src="/images/phoenix-logo.png"
                                        alt="Phoenix Tutelage"
                                        width={170}
                                        height={55}
                                    />
                                </AnimatedLink>

                                <p>
                                    Empowering students to learn,
                                    practise and grow through a
                                    connected educational experience.
                                </p>

                                <span className="footer-motto">
                                    Arena for Building Academic Warlords.
                                </span>

                            </div>

                            <div className="footer-column">
                                <h3>Explore</h3>

                                <AnimatedLink href="#examinations">Examinations</AnimatedLink>
                                <AnimatedLink href="#cbt-practice">CBT Practice</AnimatedLink>
                                <AnimatedLink href="#learning-services">Learning Services</AnimatedLink>
                                <AnimatedLink href="#past-questions">Past Questions</AnimatedLink>
                                <AnimatedLink href="#video-lessons">Video Lessons</AnimatedLink>
                            </div>

                            <div className="footer-column">
                                <h3>Discover</h3>

                                <AnimatedLink href="#study-resources">Study Resources</AnimatedLink>
                                <AnimatedLink href="#latest-news">Education News</AnimatedLink>
                                <AnimatedLink href="#student-tools">Student Tools</AnimatedLink>
                                <AnimatedLink href="#community">Community</AnimatedLink>
                                <AnimatedLink href="#about">About Phoenix</AnimatedLink>
                            </div>

                            <div className="footer-column">
                                <h3>Support</h3>

                                <AnimatedLink href="#help-centre">Help Centre</AnimatedLink>
                                <AnimatedLink href="#contact">Contact Us</AnimatedLink>
                                <AnimatedLink href="#partnerships">Partnerships</AnimatedLink>
                            </div>

                            <div className="footer-column">
                                <h3>Your Account</h3>

                                <AnimatedLink href="/login">Log In</AnimatedLink>
                                <AnimatedLink href="/signup">Create Account</AnimatedLink>
                            </div>

                        </div>

                        <div className="footer-bottom">

                            <p>
                                © {new Date().getFullYear()} Phoenix Tutelage.
                                All rights reserved.
                            </p>

                            <AnimatedLink href="#home" className="back-to-top">
                                Back to Top ↑
                            </AnimatedLink>

                        </div>

                    </div>

                </footer>

            </main>
        </>
    );
}