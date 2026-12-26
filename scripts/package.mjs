// Turns the single-file page into the installable web version.
import fs from "node:fs"
import { createHash } from "node:crypto"
const html = fs.readFileSync("dist/web/index.html", "utf8")
fs.rmSync("dist/public", { recursive: true, force: true })
fs.cpSync("public", "dist/public", { recursive: true })
fs.writeFileSync("dist/public/deluge-companion-offline.html", html)
const hosted = html.replace("</title>", '</title>\n<link rel="manifest" href="manifest.webmanifest" />\n<link rel="icon" href="icon-192.png" />\n<link rel="apple-touch-icon" href="icon-192.png" />')
fs.writeFileSync("dist/public/index.html", hosted)
const v = createHash("sha256").update(hosted).digest("hex").slice(0, 12)
const sw = fs.readFileSync("web/sw.js", "utf8").replace("%VERSION%", v)
fs.writeFileSync("dist/public/sw.js", sw)
