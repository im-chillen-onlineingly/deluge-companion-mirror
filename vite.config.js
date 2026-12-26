import { svelte } from "@sveltejs/vite-plugin-svelte"
import tailwindcss from "@tailwindcss/vite"
import { viteSingleFile } from "vite-plugin-singlefile"
import fs from "node:fs"
import { fileURLToPath } from "node:url"
const s = JSON.parse(fs.readFileSync("dist/state.json", "utf8"))
export default {
  root: "web",
  plugins: [
    svelte({ onwarn() {} }), tailwindcss(), viteSingleFile(),
    { name: "stamp", transformIndexHtml: { order: "pre", handler: (h) => h.replaceAll("%DATE%", s.date).replaceAll("%COMMIT%", s.commit).replaceAll("%SHORT%", s.commit.slice(0, 7)) } },
  ],
  resolve: { alias: { "@site": fileURLToPath(new URL("./site", import.meta.url)) } },
  build: { outDir: "../dist/web", emptyOutDir: true, assetsInlineLimit: 1e9, target: "es2022", chunkSizeWarningLimit: 1e5 },
}
