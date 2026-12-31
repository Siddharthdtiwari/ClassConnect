import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./auth";
import App from "./App";
import "./index.css";
import "./site-inline.js";
import { installWebBridge, setPageRoute } from "./webBridge";
import { toRoute } from "./legacy";
import { installUxGuards } from "./uxGuards";
import ErrorBoundary from "./components/ErrorBoundary";
setPageRoute((u) => toRoute(u, true));
// A new deploy replaces the hashed page files; an old tab then fails to load one. Reload once to pick up the new build.
window.addEventListener("vite:preloadError", (e) => { e.preventDefault(); if (!sessionStorage.getItem("th_reloaded")) { sessionStorage.setItem("th_reloaded", "1"); location.reload(); } });
installWebBridge();
installUxGuards();
// The EJS pages could use the server-side `baseUrl` (public links in WhatsApp messages); here it is the site itself.
window.baseUrl = window.location.origin;

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary><AuthProvider><App /></AuthProvider></ErrorBoundary>
    </BrowserRouter>
  </StrictMode>
);
