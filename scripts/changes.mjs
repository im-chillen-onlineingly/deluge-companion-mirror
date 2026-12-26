// Compares the shortcuts with the last published set and writes a plain summary.
import fs from "node:fs"
const next = JSON.parse(fs.readFileSync("site/components/deluge_companion/data/v4.1.0.json", "utf8"))
const slim = Object.fromEntries(next.map((s) => [`${s.subCapabilityTitle || s.capabilityParentId}: ${s.name}`, JSON.stringify([s.steps, s.views, s.firmware, s.paragraphs])]))
const prev = fs.existsSync("shortcuts.json") ? JSON.parse(fs.readFileSync("shortcuts.json", "utf8")) : null
fs.writeFileSync("dist/shortcuts.json", JSON.stringify(slim, null, 1) + "\n")
const out = { count: next.length, added: [], removed: [], edited: [] }
if (prev) {
  for (const k in slim) if (!(k in prev)) out.added.push(k); else if (prev[k] !== slim[k]) out.edited.push(k)
  for (const k in prev) if (!(k in slim)) out.removed.push(k)
}
const list = (t, a) => (a.length ? `**${t} (${a.length})**\n${a.map((x) => `- ${x}`).join("\n")}\n\n` : "")
const any = prev && out.added.length + out.removed.length + out.edited.length > 0
fs.writeFileSync("dist/changes.md", any ? list("Added", out.added) + list("Changed", out.edited) + list("Removed", out.removed) : "")
console.log(prev ? `added ${out.added.length}, changed ${out.edited.length}, removed ${out.removed.length}` : `first build, ${next.length} shortcuts`)
