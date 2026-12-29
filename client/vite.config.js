import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The React app is served by Express at the site root; the old EJS pages that
// still exist (downloads, PDFs) keep their own addresses. In dev, /api calls go to the Express server on :3000.
export default defineConfig({
  base: "/",
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:3000", "/css": "http://localhost:3000", "/js": "http://localhost:3000", "/images": "http://localhost:3000" } },
  build: { outDir: "dist", sourcemap: false },
});
