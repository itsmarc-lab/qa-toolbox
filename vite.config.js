import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import pkg from "./package.json" with { type: "json" };

function offlineWorker() {
  let output;
  return {
    name: "offline-worker",
    apply: "build",
    configResolved(config) { output = path.resolve(config.root, config.build.outDir); },
    async closeBundle() {
      async function list(dir = "") {
        const entries = await readdir(path.join(output, dir), { withFileTypes: true });
        const nested = await Promise.all(entries.map((entry) => {
          const name = path.join(dir, entry.name);
          return entry.isDirectory() ? list(name) : [name];
        }));
        return nested.flat();
      }
      const files = (await list()).filter((name) => name !== "sw.js").sort();
      const hash = createHash("sha256");
      for (const file of files) { hash.update(file); hash.update(await readFile(path.join(output, file))); }
      const template = await readFile(new URL("./src/offline-worker.js", import.meta.url), "utf8");
      hash.update(template);
      const worker = template.replace("__OFFLINE_FILES__", JSON.stringify(files.map((file) => file.split(path.sep).join("/"))))
        .replace("__OFFLINE_VERSION__", hash.digest("hex").slice(0, 16));
      await writeFile(path.join(output, "sw.js"), worker);
    },
  };
}
export default defineConfig({
  plugins: [react(), tailwindcss(), offlineWorker()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  base: "./", // relative paths, so it works under any GitHub Pages folder
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }, // footer version = package.json
});
