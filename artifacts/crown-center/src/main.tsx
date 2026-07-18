import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

// في الإنتاج على Vercel، اضبط VITE_API_URL على رابط سيرفر الـ API
// مثال: https://crown-center-api.railway.app
// في التطوير على Replit، اتركه فارغاً لاستخدام الروابط النسبية
const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
setBaseUrl(apiUrl.length > 0 ? apiUrl : null);

setAuthTokenGetter(() => localStorage.getItem("auth_token"));

createRoot(document.getElementById("root")!).render(<App />);
