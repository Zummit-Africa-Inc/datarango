/**
 * Sent with every browser request to the API. When the API is reached
 * through an ngrok tunnel on the free plan, ngrok answers browser requests
 * with a warning page unless this header is present; anywhere else it is
 * ignored. (Top-level page navigations can't carry it: ngrok shows that
 * page once per browser, and remembers the "Visit site" click.)
 */
export const TUNNEL_HEADERS: Record<string, string> = { "ngrok-skip-browser-warning": "1" };
