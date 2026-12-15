
import type { Metadata } from "next";
import ConditionalSiteHeader from "./components/conditional-site-header";
import "./globals.css";

export const metadata: Metadata = {
    title: "Phoenix Tutelage | Arena for Building Academic Warlords",
    description:
        "Learn, practise and prepare for JAMB, WAEC and your academic goals with Phoenix Tutelage.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" data-scroll-behavior="smooth">
            <body>
                <ConditionalSiteHeader />
                {children}
            </body>
        </html>
    );
}
