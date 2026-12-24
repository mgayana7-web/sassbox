import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  if (command === "build") {
    const api = process.env.VITE_API_URL?.trim();
    if (process.env.VERCEL && !api) {
      throw Error("Set VITE_API_URL to the Render API HTTPS origin in Vercel, then redeploy.");
    }
    if (api) {
      const url = new URL(api);
      if (url.protocol !== "https:" || url.origin !== api.replace(/\/$/, "")) {
        throw Error("VITE_API_URL must be an HTTPS origin without a path, e.g. https://example.onrender.com");
      }
    }
  }
  return {};
});
