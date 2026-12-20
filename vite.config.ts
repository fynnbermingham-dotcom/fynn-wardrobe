import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// `vite build` -> normal PWA build in dist/
// `vite build --mode single` -> one self-contained HTML file in dist-single/
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === "single"
      ? [
          viteSingleFile(),
          {
            name: "strip-pwa-links",
            transformIndexHtml: (html: string) =>
              html.replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, "").replace(/\s*<meta name="apple-[^>]*>/g, ""),
          },
        ]
      : []),
    {
      // claude.ai artifacts reject a literal U+FFFD; write it as a JS escape instead (both builds)
      name: "escape-replacement-char",
      enforce: "post" as const,
      closeBundle() {
        const files = mode === "single"
          ? ["dist-single/index.html"]
          : existsSync("dist/assets") ? readdirSync("dist/assets").filter((f) => f.endsWith(".js")).map((f) => "dist/assets/" + f) : [];
        for (const f of files) if (existsSync(f)) writeFileSync(f, readFileSync(f, "utf8").replace(/\uFFFD/g, "\\ufffd"));
      },
    },
  ],
  // ONNX Runtime Web finds its .wasm next to its own module; dependency pre-bundling would break that in dev
  optimizeDeps: { exclude: ["onnxruntime-web"] },
  define: { __SINGLE__: JSON.stringify(mode === "single") },
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
}));
