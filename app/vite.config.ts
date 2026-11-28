import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The QoreChain REST API (window status) sends no CORS headers, so the browser reaches it through the app's own
// origin at /qore-rest (dev and preview here; vercel.json does the same when hosted). The EVM RPC allows CORS.
const qoreRest = {
  "/qore-rest": {
    target: process.env.QORE_REST_TARGET ?? "https://api-testnet.qore.host",
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/qore-rest/, ""),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: qoreRest },
  preview: { proxy: qoreRest },
  test: { include: ["src/**/*.test.ts"], environment: "node" },
});
