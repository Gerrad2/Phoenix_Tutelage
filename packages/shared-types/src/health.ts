/** Response body of GET /health and GET /health/ready. */
export interface HealthResponse {
    status: 'ok' | 'unavailable';
    checks: Record<string, 'up' | 'down'>;
}