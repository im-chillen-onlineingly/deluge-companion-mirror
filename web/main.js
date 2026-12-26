import "./page.css"
import { mount } from "svelte"
import App from "@site/components/deluge_companion/App.svelte"
mount(App, { target: document.getElementById("app") })

const sel = document.getElementById("theme")
const mq = matchMedia("(prefers-color-scheme: light)")
const apply = () => {
  document.documentElement.dataset.theme =
    sel.value === "auto" ? (mq.matches ? "light" : "dark") : sel.value
}
try { sel.value = localStorage.getItem("dc-theme") || "auto" } catch {}
if (!sel.value) sel.value = "auto"
apply()
mq.addEventListener("change", apply)
sel.addEventListener("change", () => {
  apply()
  try { localStorage.setItem("dc-theme", sel.value) } catch {}
})

// Installed or hosted copy only. The double-click file skips all of this.
if (location.protocol.startsWith("http")) {
  document.getElementById("pdf-link-slot").innerHTML =
    ' <a id="pdf-link" href="deluge-companion-supernote.pdf">Supernote PDF</a>.'
  if ("serviceWorker" in navigator) {
    const hadCopy = !!navigator.serviceWorker.controller
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) reg.update().catch(() => {})
      })
    })
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadCopy || document.getElementById("fresh")) return
      const b = document.createElement("button")
      b.id = "fresh"
      b.textContent = "Updated shortcuts ready. Tap to load"
      b.onclick = () => location.reload()
      document.body.append(b)
    })
  }
}
