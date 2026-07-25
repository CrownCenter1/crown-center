const RENDER_API = "https://crown-center-api.onrender.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const target = RENDER_API + url.pathname + url.search;
      const proxied = new Request(target, {
        method: request.method,
        headers: request.headers,
        body: request.method !== "GET" && request.method !== "HEAD" ? request.body : undefined,
      });
      return fetch(proxied);
    }

    return env.ASSETS.fetch(request);
  },

  // Cron trigger: runs every 14 minutes to keep Render warm.
  // Render free tier sleeps after 15 min of inactivity; this prevents cold starts.
  async scheduled(event, env, ctx) {
    try {
      const res = await fetch(`${RENDER_API}/api/healthz`, { method: "GET" });
      console.log(`[keep-warm] Render health: ${res.status}`);
    } catch (err) {
      console.error(`[keep-warm] Render ping failed:`, err.message);
    }
  },
};
