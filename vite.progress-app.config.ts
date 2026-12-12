import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Explicit, local-only app integration preview. Never used by Store workflows.
export default defineConfig({
  plugins:[react()],
  define:{
    "import.meta.env.VITE_GOAL_PROGRESS_PREVIEW":JSON.stringify("true"),
    "import.meta.env.VITE_INTEGRATED_AI":JSON.stringify("true"),
  },
  build:{outDir:"local-ai-data/progress-app-preview-dist"},
});
