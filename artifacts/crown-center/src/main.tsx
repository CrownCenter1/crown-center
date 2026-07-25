import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

// API calls use relative URLs — the Cloudflare Worker proxies /api/* to Render.
    // Never set VITE_API_URL to an absolute URL in the Cloudflare deployment.
    setBaseUrl(null);

setAuthTokenGetter(() => localStorage.getItem("auth_token"));

createRoot(document.getElementById("root")!).render(<App />);
