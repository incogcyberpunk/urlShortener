import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";

// A bundle built without an API URL would send every request to the visitor's own machine,
// so builds stop here. The dev server keeps its localhost fallback (see src/lib/api.ts).
function requireApiBaseUrl(mode: string) {
  const value = loadEnv(mode, process.cwd(), "VITE_").VITE_API_BASE_URL;
  if (!value) {
    throw new Error(
      "VITE_API_BASE_URL is not set. Set it to the public HTTPS URL of the API, " +
        "for example in the Cloudflare Pages environment variables or a .env.production file.",
    );
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`VITE_API_BASE_URL must be an absolute URL, got "${value}"`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`VITE_API_BASE_URL must use https:// (or http:// for local builds), got "${value}"`);
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === "build") requireApiBaseUrl(mode);

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "src"),
      },
    },
    server: {
      port: 3000,
      host: true,
    },
  };
});
