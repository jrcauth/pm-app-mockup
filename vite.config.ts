import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// Served by GitHub Pages at /pm-app-mockup/. Routes use a hash, so no server rewrites are needed.
export default defineConfig({
  base: "/pm-app-mockup/",
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
