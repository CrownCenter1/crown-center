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
};
