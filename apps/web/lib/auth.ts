/**
 * Phoenix Tutelage
 * Authentication Utilities
 */

import { apiRequest } from "./api";

/**
 * Signs the current user out of Phoenix.
 */
export async function logout(): Promise<void> {
    await apiRequest<{
        ok: boolean;
        message: string;
    }>("/auth/logout", {
        method: "POST",
    });

    // Redirect to the login page after successful logout.
    window.location.assign("/login");
}