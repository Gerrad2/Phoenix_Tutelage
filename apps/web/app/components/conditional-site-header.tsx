"use client";

import { usePathname } from "next/navigation";
import SiteHeader from "./site-header";

export default function ConditionalSiteHeader() {
    const pathname = usePathname();

    const authPages = [
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
    ];

    if (authPages.includes(pathname)) {
        return null;
    }

    return <SiteHeader />;
}