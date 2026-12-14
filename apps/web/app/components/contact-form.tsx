"use client";

import { useEffect, useState } from "react";

export default function ContactForm() {
    const [status, setStatus] = useState("");
    const [category, setCategory] = useState("");

    useEffect(() => {
        function handleHashChange() {
            if (window.location.hash === "#partnership-enquiry") {
                setCategory("partnership");
            }
        }

        handleHashChange();

        window.addEventListener("hashchange", handleHashChange);

        return () => {
            window.removeEventListener("hashchange", handleHashChange);
        };
    }, []);

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setStatus(
            "Contact submissions are not available yet. Please check back soon."
        );
    }

    return (
        <form className="contact-form" onSubmit={handleSubmit}>
            <div className="contact-form-grid">
                <div className="form-group">
                    <label htmlFor="contact-name">Full Name</label>
                    <input
                        id="contact-name"
                        name="name"
                        type="text"
                        placeholder="Enter your full name"
                        required
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="contact-email">Email Address</label>
                    <input
                        id="contact-email"
                        name="email"
                        type="email"
                        placeholder="Enter your email address"
                        required
                    />
                </div>
            </div>

            <select
                id="contact-category"
                name="category"
                required
                value={category}
                onChange={(event) => setCategory(event.target.value)}
            >
                <option value="" disabled>
                    Select an enquiry category
                </option>
                <option value="general">General Enquiries</option>
                <option value="technical">Technical Support</option>
                <option value="partnership">Partnership Enquiries</option>
            </select>

            <div className="form-group">
                <label htmlFor="contact-subject">Subject</label>
                <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    placeholder="What is your enquiry about?"
                    required
                />
            </div>

            <div className="form-group">
                <label htmlFor="contact-message">Message</label>
                <textarea
                    id="contact-message"
                    name="message"
                    rows={6}
                    placeholder="Write your message here..."
                    required
                />
            </div>

            <button type="submit" className="contact-submit">
                Send Message
            </button>

            {status && (
                <p className="contact-form-status" role="status">
                    {status}
                </p>
            )}
        </form>
    );
}