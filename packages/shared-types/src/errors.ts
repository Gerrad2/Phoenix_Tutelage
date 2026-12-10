/** Shape of every error response from the API. Never includes stack traces. */
export interface ApiError {
    statusCode: number;
    error: string;
    message: string | string[];
}