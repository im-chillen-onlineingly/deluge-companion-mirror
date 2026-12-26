// Makes the Supernote Manta PDF: 3:4 pages, black on white, linked throughout.
import fs from "node:fs"
import { createRequire } from "node:module"
import puppeteer from "puppeteer-core"
import { PDFDocument, PDFName, PDFDict, PDFArray } from "pdf-lib"
import { Action, actionDescriptions } from "../site/components/deluge_companion/data/actions"
import { Control, controlDescriptions } from "../site/components/deluge_companion/data/targets"
import { viewsById } from "../site/components/deluge_companion/data/views"
import { getMenuContextLabel } from "../site/components/deluge_companion/data/menu_contexts"
import { controlSvgIds } from "../site/components/deluge_companion/data/control_svg_ids"

const C = "site/components/deluge_companion/"
const data: any[] = JSON.parse(fs.readFileSync(C + "data/v4.1.0.json", "utf8"))
const state = JSON.parse(fs.readFileSync("dist/state.json", "utf8"))
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const nice = (s: string) => cap(s.toLowerCase())

// ---- names -------------------------------------------------------------
const special: Record<number, string> = {
  [Control.PARAMBUTTON]: "Any parameter button", [Control.PARAMBUTTON1]: "Level / Pan", [Control.PARAMBUTTON2]: "Cutoff / Res",
  [Control.PARAMBUTTON3]: "Attack / Release", [Control.PARAMBUTTON4]: "Delay time / amount", [Control.PARAMBUTTON5]: "Sidechain / Reverb",
  [Control.PARAMBUTTON6]: "Mod rate / depth", [Control.PARAMBUTTON7]: "Stutter / Custom 1", [Control.PARAMBUTTON8]: "Custom 2 / 3",
  [Control.MIDI]: "MIDI", [Control.X]: "Horizontal ◀▶", [Control.Y]: "Vertical ▼▲", [Control.WAVE_LOOP_START]: "Wave loop start",
}
const cname = (c: number) => special[c] ?? cap(controlDescriptions[c as Control]?.title ?? "?")
const knobs = new Set<number>([Control.X, Control.Y, Control.SELECT, Control.TEMPO, Control.PARAMETER, Control.LOWER_PARAM, Control.UPPER_PARAM])
const flat = (s: any) => s.steps.flatMap((x: any) => x.substeps ?? [x])
const controlsOf = (s: any): number[] => [...new Set<number>(flat(s).map((x: any) => (x.action === Action.MENU ? Control.MENU : x.control)))].filter((c) => c !== Control.NONE)

// ---- one step, e.g. "hold SHIFT + press SELECT" ------------------------
type Fmt = (action: string, control: string, c: number) => string
function steps(list: any[], f: Fmt): string[] {
  return list.map((st) => {
    const sub = st.substeps ?? [st], out: string[] = []
    for (let i = 0; i < sub.length; i++) {
      const a = sub[i], b = sub[i + 1]
      if (a.action === Action.MENU) { out.push(f("menu", a.label || getMenuContextLabel(a.menuContext), Control.MENU)); continue }
      if (b && a.action === Action.PRESS && b.action === Action.TURN && a.control === b.control && knobs.has(a.control)) { out.push(f("press & turn", cname(a.control), a.control)); i++; continue }
      out.push(f(actionDescriptions[a.action as Action].title, cname(a.control), a.control))
    }
    return out.join(" + ")
  })
}
const boxed: Fmt = (a, n, c) => `<span class="st"><i>${a}</i> <a href="#c${c}"><b>${esc(n)}</b></a></span>`
const plain: Fmt = (a, n) => `${a} <b>${esc(n)}</b>`
const boxes = (l: any[]) => steps(l, boxed).map((s) => `<span class="box">${s}</span>`).join(" ")
const short = (s: any) => steps(s.steps, plain).join(", ")

function para(p: any): string {
  if (p.type) {
    const text = p.spans.map((s: any) => s.text ?? "").join("")
    let h = "", ul = false
    for (const raw of text.split(/\r?\n/)) {
      const m = raw.match(/^\s*[-*]\s+(.*)$/)
      if (m) { h += (ul ? "" : "<ul>") + `<li>${esc(m[1])}</li>`; ul = true }
      else { if (ul) h += "</ul>"; ul = false; if (raw.trim()) h += `<p>${esc(raw.trim())}</p>` }
    }
    return h + (ul ? "</ul>" : "")
  }
  return `<p>${p.spans.map((s: any) => (s.text ? esc(s.text) : "") + (s.steps ? steps(s.steps, plain).join(", ") : "")).join("")}</p>`
}

// ---- sections, in the site's own order ---------------------------------
data.forEach((s, i) => (s.id = "s" + i))
const parents: { id: string; key: string; title: string; subs: { id: string; title: string; items: any[] }[] }[] = []
for (const s of data) {
  let p = parents.find((x) => x.key === s.capabilityParentId)
  if (!p) parents.push((p = { id: "p" + parents.length, key: s.capabilityParentId, title: nice(s.capabilityParentId), subs: [] }))
  const t = s.subSubCapabilityTitle ?? s.subCapabilityTitle ?? p.title
  let u = p.subs.find((x) => x.title === t)
  if (!u) p.subs.push((u = { id: p.id + "-" + p.subs.length, title: t, items: [] }))
  u.items.push(s)
}

// ---- blocks; the browser packs these onto pages ------------------------
// attrs: data-new starts a page, data-keep stays with the next block, data-run sets the page's running title
const B: string[] = []
const block = (html: string, o: { cls?: string; nu?: boolean; keep?: boolean; run?: string; rep?: string } = {}) =>
  B.push(`<div class="b ${o.cls ?? ""}"${o.nu ? " data-new" : ""}${o.keep ? " data-keep" : ""}${o.run ? ` data-run="${esc(o.run)}"` : ""}>${html}</div>`)
const row = (href: string, left: string, sub = "") => `<a class="row" href="#${href}"><span class="l">${left}${sub ? `<small>${sub}</small>` : ""}</span><span class="pg" data-pg="${href}"></span></a>`

// home
block(`<h1 id="home" class="cover">Deluge Companion</h1><p class="meta">${data.length} shortcuts. Made ${state.date} from Deluge Community Firmware source ${state.commit.slice(0, 7)}.</p>
<div class="tiles"><a href="#panel">Find by control<small>tap a button on the panel</small></a><a href="#views">Find by view<small>song, clip, kit, automation…</small></a><a href="#az">A to Z<small>every shortcut by name</small></a></div>`, { nu: true, run: "Contents" })
for (const p of parents) {
  block(p.subs.length === 1 && p.subs[0].title === p.title ? "" : `<div class="toch">${esc(p.title)}</div>`, { keep: true })
  for (const u of p.subs) block(row(u.id, esc(u.title) + ` <em>${u.items.length}</em>`))
}

// panel
let svg = fs.readFileSync(C + "components/svg/Deluge.svg", "utf8").replace(/^[\s\S]*?(?=<svg)/, "")
svg = svg.replace(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/g, (_m, r, g, b) => { const l = 255 - Math.round((+r + +g + +b) / 3); const v = l > 60 && l < 200 ? 205 : l; return `rgb(${v},${v},${v})` })
  .replace(/(fill|stroke):white/g, "$1:rgb(0,0,0)").replace(/(fill|stroke):black/g, "$1:rgb(255,255,255)")
  .replace('style="', 'style="fill:white;')
const crop = (n: string, vb: string, w: number) => {
  let s = svg.replace(/viewBox="[^"]*"/, `viewBox="${vb}"`).replace('width="100%" height="100%"', `width="${w}" height="${(w * +vb.split(" ")[3]) / +vb.split(" ")[2]}"`)
  s = s.replace(/\bid="([^"]*)"/g, `data-id="$1" id="${n}$1"`).replace(/url\(#/g, `url(#${n}`).replace(/href="#/g, `href="#${n}`)
  return `<div class="map">${s}</div>`
}
const W = 556
block(`<h1 id="panel">Find by control</h1><p class="meta">Tap a button or knob to see every shortcut that uses it.</p>` +
  crop("L", "75 0 1030 580", W) + crop("R", "1095 0 1000 580", W), { nu: true, run: "Find by control" })
const used = new Map<number, any[]>()
for (const s of data) for (const c of controlsOf(s)) used.set(c, [...(used.get(c) ?? []), s])
const cs = [...used.keys()].sort((a, b) => cname(a).replace(/^'/, "").localeCompare(cname(b).replace(/^'/, "")))
block(`<h2>All controls</h2>`, { nu: true, keep: true, cls: "nob" })
for (const c of cs) block(row("c" + c, esc(cname(c)) + ` <em>${used.get(c)!.length}</em>`))
// PARAMBUTTON shortcuts apply to each numbered button; unnumbered link target for buttons with none of their own
const target: Record<string, number> = {}
for (const [c, ids] of Object.entries(controlSvgIds)) for (const id of ids!) if (used.has(+c) && (target[id] === undefined || +c !== Control.PARAMBUTTON && +c !== Control.PARAMETER && +c !== Control.PERFORMANCE)) target[id] = +c

// sections
for (const p of parents) {
  p.subs.forEach((u, k) => {
    const one = p.subs.length === 1 && u.title === p.title
    block((k === 0 ? `<h1 id="${p.id}">${esc(p.title)}</h1>` : "") + (one ? `<a id="${u.id}"></a>` : `<h2 id="${u.id}">${esc(u.title)}</h2>`), { nu: true, keep: true, run: u.title })
    for (const s of u.items) {
      const fw = s.firmware.length > 1 ? "Official + Community" : s.firmware[0] === 1 ? "Community" : "Official"
      block(`<h3 id="${s.id}">${esc(s.name)}</h3><div class="steps">${boxes(s.steps)}</div>${s.paragraphs.map(para).join("")}<div class="tags"><b>${fw}</b>${s.views.map((v: number) => ` · <a href="#v${v}">${esc(viewsById[v as 0].title)}</a>`).join("")}</div>`, { cls: "sc" })
    }
  })
}

// by control
for (const c of cs) {
  block(`<h2 id="c${c}">${esc(cname(c))}</h2>`, { nu: used.get(c)!.length > 12 || c === cs[0], keep: true, run: "Control: " + cname(c), cls: "grp" })
  for (const s of used.get(c)!) block(row(s.id, short(s), esc(s.name)), { cls: "flip" })
}
// by view
const vs = Object.values(viewsById).filter((v) => data.some((s) => s.views.includes(v.id)))
block(`<h1 id="views">Find by view</h1>`, { nu: true, keep: true, run: "Find by view" })
for (const v of vs) block(row("v" + v.id, esc(v.title) + ` <em>${data.filter((s) => s.views.includes(v.id)).length}</em>`))
for (const v of vs) {
  const l = data.filter((s) => s.views.includes(v.id))
  block(`<h2 id="v${v.id}">${esc(v.title)}</h2>`, { nu: true, keep: true, run: "View: " + v.title })
  for (const s of l) block(row(s.id, esc(s.name), short(s)))
}
// a-z
const az = [...data].sort((a, b) => a.name.replace(/^\W+/, "").localeCompare(b.name.replace(/^\W+/, "")))
const letter = (s: any) => { const l = s.name.replace(/^\W+/, "")[0].toUpperCase(); return /[A-Z]/.test(l) ? l : "0-9" }
const letters = [...new Set(az.map(letter))]
block(`<h1 id="az">A to Z</h1><div class="letters">${letters.map((l) => `<a href="#l${l}">${l}</a>`).join("")}</div>`, { nu: true, run: "A to Z" })
let last = ""
for (const s of az) {
  if (letter(s) !== last) block(`<div class="toch" id="l${(last = letter(s))}">${last}</div>`, { keep: true })
  block(row(s.id, esc(s.name), s.subSubCapabilityTitle ?? s.subCapabilityTitle ?? nice(s.capabilityParentId)), { cls: "az" })
}
block(`<h2>About this copy</h2><p>Text and panel drawing come from the Deluge Community Firmware website, GPL-3.0: github.com/SynthstromAudible/DelugeFirmware, commit ${state.commit}. Original Companion by Florian Heft, with an earlier implementation by Matthew. The project notes that some shortcuts may be incorrect or missing.</p>`, { nu: true, run: "About" })

// ---- render ------------------------------------------------------------
const req = createRequire(import.meta.url)
const font = (w: number, st = "normal") => `@font-face{font-family:AH;font-weight:${w};font-style:${st};src:url(data:font/woff2;base64,${fs.readFileSync(req.resolve(`@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-${w}-${st}.woff2`)).toString("base64")})}`
const css = `${font(400)}${font(700)}${font(400, "italic")}
@page{size:6.4in 8.5333in;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font:11pt/1.35 AH,"DejaVu Sans",sans-serif;color:#000;background:#fff}a{color:#000;text-decoration:none}
.page{width:614.4px;height:819px;overflow:hidden;position:relative;break-after:page;padding:50px 28px 30px}.page:last-child{break-after:auto}
.bar{position:absolute;top:0;left:0;right:0;height:38px;padding:0 20px;display:flex;align-items:stretch;border-bottom:1.5px solid #000;font-size:9.5pt}
.bar a{display:flex;align-items:center;padding:0 9px;font-weight:700}.bar .run{margin-left:auto;align-self:center;padding-right:9px;overflow:hidden;white-space:nowrap}
.body{height:739px}.no{position:absolute;bottom:9px;right:28px;font-size:9pt}
h1{font-size:21pt;line-height:1.15;margin-bottom:8px}h2{font-size:15pt;line-height:1.2;margin-bottom:6px}h3{font-size:12.5pt;line-height:1.25}
.grp{padding-top:14px}.cover{font-size:27pt}.meta{font-size:10pt;margin-bottom:10px}
.tiles{display:flex;gap:8px;margin:4px 0 8px}.tiles a{flex:1;border:1.5px solid #000;border-radius:7px;padding:9px 10px;font-weight:700}.tiles small{display:block;font-weight:400;font-size:9pt}
.toch{font-weight:700;font-size:11.5pt;padding-top:7px;border-bottom:1.5px solid #000}
.row{display:flex;align-items:baseline;gap:12px;border-bottom:1px solid #999;padding:3px 0}.row .l{flex:1}.row small{display:block;font-size:9.5pt}.row em{font-style:normal;font-size:9pt}.pg{font-variant-numeric:tabular-nums}
.flip small{font-size:10.5pt}
.sc{border-bottom:1px solid #999;padding:8px 0 7px}.steps{margin:5px 0;line-height:1.95}.box{border:1.3px solid #000;border-radius:5px;padding:3px 7px;-webkit-box-decoration-break:clone;box-decoration-break:clone}.st{white-space:nowrap}.st i{font-style:italic}
.sc p{margin-top:3px}.sc ul{margin:2px 0 2px 18px}.tags{font-size:9pt;margin-top:4px}
.map{position:relative;border:1px solid #000;margin-bottom:8px}.map svg{display:block}.map a{position:absolute}
.letters{display:flex;flex-wrap:wrap;gap:6px}.letters a{border:1px solid #000;border-radius:5px;min-width:34px;text-align:center;padding:4px 6px;font-weight:700}`
fs.mkdirSync("dist/public", { recursive: true })
fs.writeFileSync("dist/pdf.html", `<!doctype html><html lang="en"><meta charset="utf-8"><title>Deluge Companion</title><style>${css}</style><body><div id="src" class="page"><div class="body">${B.join("\n")}</div></div></body></html>`)

const exe = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p))
const browser = await puppeteer.launch({ executablePath: exe, args: ["--no-sandbox"] })
const page = await browser.newPage()
await page.goto("file://" + fs.realpathSync("dist/pdf.html"))
await page.evaluate("document.fonts.ready.then(() => 0)")
// The panel's printed labels are one white picture; turn it black for paper.
await page.evaluate(`(async () => {
  const done = {}
  for (const im of document.querySelectorAll(".map image")) {
    const key = im.hasAttribute("href") ? "href" : "xlink:href", src = im.getAttribute(key)
    if (!done[src]) {
      const i = new Image(); i.src = src; await i.decode()
      const c = document.createElement("canvas"); c.width = i.width; c.height = i.height
      const x = c.getContext("2d"); x.drawImage(i, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height), a = d.data
      for (let k = 0; k < a.length; k += 4) { a[k] = 255 - a[k]; a[k + 1] = 255 - a[k + 1]; a[k + 2] = 255 - a[k + 2] }
      x.putImageData(d, 0, 0); done[src] = c.toDataURL()
    }
    im.setAttribute(key, done[src])
  }
})()`)
const info = await page.evaluate(`((target) => {
  const missing = []
  for (const m of document.querySelectorAll(".map")) {
    const box = m.getBoundingClientRect()
    for (const id in target) {
      const el = m.querySelector('[data-id="' + id + '"]')
      if (!el) { missing.push(id); continue }
      const r = el.getBoundingClientRect(), cx = r.x + r.width / 2
      if (cx < box.x || cx > box.right || r.y > box.bottom || r.bottom < box.y) continue
      const a = document.createElement("a"), g = 5
      a.href = "#c" + target[id]
      a.style.cssText = "left:" + (r.x - box.x - 1 - g) + "px;top:" + (r.y - box.y - 1 - g) + "px;width:" + (r.width + 2 * g) + "px;height:" + (r.height + 2 * g) + "px"
      a.dataset.hit = id
      m.append(a)
    }
    m.style.overflow = "hidden"
  }
  const src = document.getElementById("src"), H = 739
  const bs = [...src.querySelectorAll(".b")], hs = bs.map((b) => b.getBoundingClientRect().height)
  let pages = [], body, y = 0, run = "", tall = []
  const fresh = () => {
    const p = document.createElement("div"); p.className = "page"
    p.innerHTML = '<div class="bar"><a href="#home">Contents</a><a href="#panel">Controls</a><a href="#views">Views</a><a href="#az">A–Z</a><span class="run"></span></div><div class="body"></div><div class="no">' + (pages.length + 1) + "</div>"
    p.querySelector(".run").textContent = run
    pages.push(p); body = p.querySelector(".body"); y = 0
  }
  bs.forEach((b, i) => {
    let need = hs[i], j = i
    while (bs[j].hasAttribute("data-keep") && bs[j + 1]) need += hs[++j]
    const nu = !body || b.hasAttribute("data-new") || y + need > H
    if (b.dataset.run) run = b.dataset.run
    if (nu) fresh()
    if (hs[i] > H) tall.push(b.textContent.slice(0, 60))
    body.append(b); y += hs[i]
  })
  src.remove(); document.body.append(...pages)
  const where = {}
  pages.forEach((p, n) => p.querySelectorAll("[id]").forEach((e) => (where[e.id] = n + 1)))
  document.querySelectorAll("[data-pg]").forEach((e) => (e.textContent = where[e.dataset.pg] ?? "?"))
  const dead = [...document.querySelectorAll('a[href^="#"]')].filter((a) => !document.getElementById(a.getAttribute("href").slice(1))).map((a) => a.getAttribute("href"))
  return { pages: pages.length, tall, dead: [...new Set(dead)], missing: [...new Set(missing)], hits: [...new Set([...document.querySelectorAll("[data-hit]")].map((a) => a.dataset.hit))].length, targets: Object.keys(target).length }
})(${JSON.stringify(target)})`) as any
console.log("PDF", info)
if (info.tall.length || info.dead.length || info.missing.length || info.hits !== info.targets) throw new Error("PDF check failed: a link, a panel button or an oversized entry needs attention")
await page.pdf({ path: "dist/public/deluge-companion-supernote.pdf", preferCSSPageSize: true, printBackground: true, outline: true, tagged: true, timeout: 120000 })
await browser.close()

// Chrome points links at names. Simple PDF readers cope better with direct page targets.
const file = "dist/public/deluge-companion-supernote.pdf"
const pdf = await PDFDocument.load(fs.readFileSync(file))
const dests = pdf.catalog.lookup(PDFName.of("Dests"), PDFDict)
let n = 0
for (const p of pdf.getPages()) {
  const annots = p.node.Annots()
  for (let i = 0; i < (annots?.size() ?? 0); i++) {
    const a = annots!.lookup(i, PDFDict), d = a.get(PDFName.of("Dest"))
    if (!(d instanceof PDFName)) continue
    a.set(PDFName.of("Dest"), dests.lookup(d, PDFArray))
    n++
  }
}
if (!n) throw new Error("No links found in the PDF")
pdf.setTitle(`Deluge Companion ${state.date}`)
fs.writeFileSync(file, await pdf.save())
console.log(`${n} links`)
