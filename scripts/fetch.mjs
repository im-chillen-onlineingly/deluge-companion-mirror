// Gets the Companion source from the Deluge firmware repo and works out a
// fingerprint of the parts we use, so unrelated firmware commits are ignored.
import { execFileSync as x } from "node:child_process"
import fs from "node:fs"
const REPO = process.env.UPSTREAM_REPO || "https://github.com/SynthstromAudible/DelugeFirmware"
const git = (...a) => x("git", ["-C", "upstream", ...a], { encoding: "utf8" }).trim()
if (process.env.UPSTREAM_DIR) {
  fs.rmSync("upstream", { recursive: true, force: true })
  fs.symlinkSync(process.env.UPSTREAM_DIR, "upstream")
} else {
  fs.rmSync("upstream", { recursive: true, force: true })
  x("git", ["clone", "--depth", "1", "--filter=blob:none", "--sparse", REPO, "upstream"], { stdio: "inherit" })
  git("sparse-checkout", "set", "website/src/components", "website/src/assets", "website/src/styles")
}
const paths = ["website/src/components/deluge_companion", "website/src/assets/icons", "website/src/styles/directives"]
const fingerprint = paths.map((p) => git("rev-parse", `HEAD:${p}`)).join("-")
const commit = git("rev-parse", "HEAD")
const old = fs.existsSync("state.json") ? JSON.parse(fs.readFileSync("state.json", "utf8")) : {}
fs.mkdirSync("dist", { recursive: true })
fs.writeFileSync("dist/state.json", JSON.stringify({ fingerprint, commit, date: new Date().toISOString().slice(0, 10) }, null, 2) + "\n")
const changed = old.fingerprint !== fingerprint
console.log(changed ? "Companion source has changed" : "No change", commit)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`)
fs.rmSync("site", { recursive: true, force: true })
for (const d of ["components", "assets", "styles"]) fs.cpSync(`upstream/website/src/${d}`, `site/${d}`, { recursive: true })
