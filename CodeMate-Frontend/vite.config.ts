// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { access, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const nitroOptions = {
  ...(process.env["CF_PAGES"] ? { preset: "cloudflare_pages" } : {}),
  hooks: {
    compiled: async (nitro: { options: { preset?: string; output: { serverDir?: string } } }) => {
      if (nitro.options.preset !== "cloudflare-pages") return;

      const workerDir = nitro.options.output.serverDir;
      if (!workerDir) throw new Error("Cloudflare Pages Nitro output has no server directory.");

      const workerEntry = resolve(workerDir, "index.js");
      await access(workerEntry);
      // Pages emits index.js; the TanStack prerender shim imports Nitro's index.mjs entry.
      await mkdir(workerDir, { recursive: true });
      await writeFile(resolve(workerDir, "index.mjs"), 'export { default } from "./index.js";\n');
    },
  },
};

export default defineConfig({
  nitro: nitroOptions,
  vite: {
    server: {
      proxy: {
        "/api": {
          target: "http://localhost:8787",
          changeOrigin: true,
        },
      },
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    spa: { enabled: true },
  },
});
