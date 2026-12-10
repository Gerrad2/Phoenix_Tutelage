
import type { Metadata } from "next";
import SiteHeader from "./components/site-header";
import PhoenixAnimations from "./components/phoenix-animations";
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
        <html lang="en">
            <body>
                <SiteHeader />
                <PhoenixAnimations />
                {children}
            </body>
        </html>
    );
}
