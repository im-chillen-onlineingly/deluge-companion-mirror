# Deluge Companion mirror

An offline copy of the [Deluge Companion](https://delugecommunity.com/reference/deluge_companion/) that keeps itself current.

Once a day GitHub checks the Companion's source in the Deluge firmware repo. If it changed, it rebuilds and publishes:

- **The web app** (the site's front page): open it on a phone, install it, and it works offline. It updates itself when opened with a connection.
- **`deluge-companion-supernote.pdf`**: linked PDF sized for the Supernote Manta.
- **`deluge-companion-offline.html`**: one file to double-click on a computer.

It then opens an issue listing the shortcuts that were added, changed or removed, so you get an email.

## Setup

1. Create a **public** repo (free GitHub Pages needs that) and push these files to `main`.
2. Settings > Pages > Source: **GitHub Actions**.
3. Actions > Check for updates > **Run workflow**. Use the same button any time you want a fresh build.

If upstream reorganises its code, the build fails, GitHub emails you, and the last good copy stays up.

## Build it locally

`npm ci && npm run fetch && npm run build` (needs Node 22 and Chrome). Results land in `dist/public`.

## Credit and licence

Companion code, data and panel drawing: Deluge Community Firmware, GPL-3.0. Original implementations by [Florian Heft](https://fheft.github.io/deluge-companion/) and [Matthew](https://handeyeco.github.io/deluge-shortcuts). This repo is GPL-3.0 too; see `LICENSE`.
