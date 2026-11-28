import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build` -> normal static site in dist/ (Vercel, Netlify, S3 + CloudFront, Azure Static Web Apps)
// `npm run build:single` -> one self-contained dist-single/index.html (used for the claude.ai artifact)
export default defineConfig(({ mode }) => ({
  plugins: mode === "single" ? [react(), viteSingleFile()] : [react()],
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
  server: { proxy: { "/api/contact": "http://localhost:8001", "/api": "http://localhost:8000" } }
}));
