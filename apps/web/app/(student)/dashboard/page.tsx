"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { logout } from "../../../lib/auth";
import { apiRequest } from "../../../lib/api";

export default function LearnPage() {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [error, setError] = useState("");

    // Check whether the student has an active session.
    useEffect(() => {
        let active = true;

        async function checkSession() {
            try {
                const session = await apiRequest<{
                    signedIn: boolean;
                }>("/auth/session");

                if (!session.signedIn) {
                    router.replace("/login");
                    return;
                }

                if (active) {
                    setLoading(false);
                }
            } catch {
                router.replace("/login");
            }
        }

        checkSession();

        return () => {
            active = false;
        };
    }, [router]);

    // Log the student out.
    async function handleLogout() {
        try {
            setLoggingOut(true);
            setError("");

            await logout();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to log out. Please try again."
            );

            setLoggingOut(false);
        }
    }

    if (loading) {
        return (
            <main>
                <p>Checking your session...</p>
            </main>
        );
    }

    return (
        <main
            style={{
                minHeight: "100vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px",
                background: "#f3f6fd",
                fontFamily: "Arial, sans-serif",
            }}
        >
            <section
                style={{
                    width: "100%",
                    maxWidth: "520px",
                    padding: "40px",
                    background: "#ffffff",
                    borderRadius: "20px",
                    textAlign: "center",
                    boxShadow: "0 12px 40px rgba(6, 27, 73, 0.08)",
                }}
            >
                <h1
                    style={{
                        color: "#061b49",
                        fontSize: "28px",
                        marginBottom: "12px",
                    }}
                >
                    Welcome to Phoenix Tutelage!
                </h1>

                <p
                    style={{
                        color: "#66758f",
                        lineHeight: 1.7,
                        marginBottom: "28px",
                    }}
                >
                    You have successfully signed in.
                    Your Phoenix learning journey starts here.
                </p>

                {error && (
                    <p style={{ color: "#dc2626", marginBottom: "16px" }}>
                        {error}
                    </p>
                )}

                <button
                    onClick={handleLogout}
                    disabled={loggingOut}
                    style={{
                        padding: "13px 28px",
                        border: "none",
                        borderRadius: "10px",
                        background: "#061b49",
                        color: "#ffffff",
                        fontSize: "15px",
                        fontWeight: 600,
                        cursor: loggingOut ? "not-allowed" : "pointer",
                        opacity: loggingOut ? 0.7 : 1,
                    }}
                >
                    {loggingOut ? "Signing out..." : "Log Out"}
                </button>
            </section>
        </main>
    );
}