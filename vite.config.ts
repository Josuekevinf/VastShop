import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

// BASE_PATH : "/" pour un domaine personnalisé ou un dépôt nommé <compte>.github.io,
// "/<nom-du-dépôt>/" pour une page de projet GitHub Pages (renseigné automatiquement par le workflow).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.BASE_PATH || "/";
  return {
    base,
    plugins: [
      tanstackRouter({ target: "react", autoCodeSplitting: true }),
      react(),
      tailwindcss(),
      tsconfigPaths(),
    ],
  };
});
