import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Separate fictional-data entry point; the normal app/Store build stays unchanged.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "local-ai-data/progress-prototype-dist",
    rollupOptions: { input: "goal-progress-prototype.html" },
  },
});
