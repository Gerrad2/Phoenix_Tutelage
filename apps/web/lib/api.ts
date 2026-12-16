/**
 * Phoenix Tutelage
 * Frontend API Connection
 */

// The address of our backend server.
const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";


/**
 * A reusable function for sending requests to our backend.
 */
export async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<T> {

    // Send the request to the backend.
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,

        // Tell the backend that we are sending JSON.
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
        },

        // Allow browser cookies to accompany requests.
        credentials: "include",
    });

    // Read the response from the backend.
    const data: unknown = await response.json().catch(() => null);

    // Check whether the backend returned an error.
    if (!response.ok) {
        let message = "Something went wrong. Please try again.";

        if (
            typeof data === "object" &&
            data !== null &&
            "message" in data
        ) {
            const serverMessage = (data as { message: unknown }).message;

            if (typeof serverMessage === "string") {
                message = serverMessage;
            } else if (Array.isArray(serverMessage)) {
                message = serverMessage.join(", ");
            }
        }

        throw new Error(message);
    }

    // Return the successful response.
    return data as T;
}