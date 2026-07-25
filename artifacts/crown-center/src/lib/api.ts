// API calls use relative URLs — the Cloudflare Worker proxies /api/* to Render.
    // Do NOT use VITE_API_URL here; it was pointing to the old Railway URL.

    export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
    return fetch(path, init);
    }
    