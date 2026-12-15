import Image from "next/image";

const testimonials = [
    {
        quote: "Phoenix has changed the way I prepare for my examinations.",
        name: "A Phoenix Student",
        role: "JAMB Candidate",
    },
    {
        quote: "Learning becomes easier when you have the right tools.",
        name: "A Phoenix Student",
        role: "Aspiring University Student",
    },
    {
        quote: "Every practice session brings me closer to my goals.",
        name: "A Phoenix Student",
        role: "Phoenix Learner",
    },
];

export default function AuthBrandPanel() {
    return (
        <section className="auth-brand-panel">

            <div className="auth-brand-glow" />
            <div className="auth-brand-orbit auth-orbit-one" />
            <div className="auth-brand-orbit auth-orbit-two" />

            <div className="auth-brand-content">

                <div className="auth-brand-logo">
                    <Image
                        src="/images/phoenix-logo.png"
                        alt="Phoenix Tutelage"
                        width={52}
                        height={52}
                        priority
                    />

                    <span>Phoenix Tutelage</span>
                </div>

                <div className="auth-brand-message">

                    <span className="auth-brand-eyebrow">
                        YOUR JOURNEY. YOUR FUTURE.
                    </span>

                    <h1>
                        Unlock Your
                        <span className="auth-headline-highlight">
                            {" "}Full Potential.
                        </span>
                    </h1>

                    <p>
                        Your ambitions deserve more than ordinary learning.
                        Discover a smarter way to prepare, practise and
                        achieve your academic goals.
                    </p>

                </div>

                <div className="auth-testimonials">

                    <div className="auth-testimonials-heading">
                        <span>STUDENT EXPERIENCES</span>
                        <span className="auth-testimonial-indicator">
                            <i />
                            LEARNING TOGETHER
                        </span>
                    </div>

                    <div className="auth-testimonial-track">

                        {[...testimonials, ...testimonials].map(
                            (item, index) => (
                                <article
                                    className="auth-testimonial-card"
                                    key={index}
                                >
                                    <div className="auth-testimonial-stars">
                                        ★★★★★
                                    </div>

                                    <p>"{item.quote}"</p>

                                    <div className="auth-testimonial-person">
                                        <div className="auth-testimonial-avatar">
                                            {item.name.charAt(0)}
                                        </div>

                                        <div>
                                            <strong>{item.name}</strong>
                                            <span>{item.role}</span>
                                        </div>
                                    </div>
                                </article>
                            )
                        )}

                    </div>
                </div>

                <div className="auth-brand-footer">
                    <span>BUILT FOR AMBITION.</span>
                    <span>POWERED BY LEARNING.</span>
                </div>

            </div>
        </section>
    );
}