<div align="center">

# DSH Drawio

**Self-contained local Draw.io diagramming studio for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness).**

[![Version](https://img.shields.io/badge/version-0.2.0--alpha.20-blue.svg)](./package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](./package.json)
[![Draw.io](https://img.shields.io/badge/draw.io-v32.8.3-orange.svg)](./editor-lock.json)

[Features](#features) · [Quick Start](#quick-start) · [Usage & Exports](#usage--exports) · [Style Studio](#style-studio) · [AI Studio](#ai-studio) · [Development](#development) · [License](#license--attribution)

</div>

---

## Overview

**DSH Drawio** embeds a pinned, locally cached [Draw.io](https://github.com/jgraph/drawio) editor directly inside DeepSeek Harness (`dsh`). It runs completely self-contained—**no extra ports, no separate engine process, no tunnel hostnames, and no third-party cloud editor dependencies**.

If the pinned Draw.io archive is missing or fails SHA-256 verification, Drawio Studio fails closed instead of falling back to a remote editor.

---

## Features

| Area | Capabilities |
| :--- | :--- |
| **Local Editor Runtime** | Pinned Draw.io `v32.8.3` (`draw.war`, SHA-256 verified). Zero extra ports or processes. Built-in Safari & Cloudflare Rocket Loader compatibility. |
| **Guarded Workspace Editing** | Open `.drawio` (and `.drawio.xml` with host sniff/dispatch) from Better Sidebar. Version-guarded **Save**, **Save As**, folder-menu create, and opt-in autosave with automatic copy-editing fallback. |
| **Exports & Previews** | Export to **PNG** (48 px white safe margin), **passive SVG**, **local raster A4 PDF** (single-page or multi-page up to 30 pages), and `.drawio` XML—either as downloads or sibling workspace files. |
| **Style Studio & Inspector** | 9 built-in presets (defaulting to **Soft Pastel Explainer**), 4 apply modes (`Semantic`, `Uniform`, `Keep Colors`, `Colors Only`), live debounced raster preview, synchronized diff comparison, and personal JSON palettes. |
| **Consent-Gated AI Studio** | Propose diagrams or edits using a chosen DSH provider/model with explicit disclosure, optional editable session context (up to 6 recent messages), and side-by-side read-only diff preview. |
| **Theme & Viewport Sync** | **Theme → Theo DSH** follows DSH's resolved theme (deferring dirty reloads). Remembers last page index and zoom per workspace/browser session. |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22`
- **DeepSeek Harness (`dsh`)** with Better Sidebar / web profile support

### 1. Clone, Fetch Editor, and Build

```sh
git clone https://github.com/sonhoang23/dsh-drawio.git
cd dsh-drawio

# Download and SHA-256 verify the pinned Draw.io WAR (54.5 MB)
npm run editor:fetch

# Run unit tests and build client bundle
npm test
npm run build
```

> [!NOTE]
> No upstream binaries are committed to this repository. `npm run editor:fetch` downloads `draw.war` (`v32.8.3`) into `.editor-cache/` and verifies its exact size and SHA-256 hash against [`editor-lock.json`](./editor-lock.json).

### 2. Install into DSH

From the parent directory of `dsh-drawio`:

```sh
dsh plugin --profile web add ./dsh-drawio
dsh --profile web
```

Open **Drawio Studio** from **Better Sidebar** to start creating blank diagrams, importing local XML, or editing workspace `.drawio` files.

### 3. Updating an Existing Installation

```sh
cd dsh-drawio
git pull --ff-only
```

- Run `npm run editor:fetch` only if the pinned archive in `.editor-cache/` is missing or [`editor-lock.json`](./editor-lock.json) changed.
- **Fully stop and restart the DSH Host** (not just the browser), then reload open browser tabs so Host and client protocols stay in sync.

---

## Usage & Exports

### Workspace Editing & Safety

- **Version-guarded writes:** Uses native DSH `fs.writeBytes` with an active owner session and `workspace-write` policy. Stale version conflicts preserve your draft and never silently overwrite files.
- **Exclusive creation:** **Save As** and folder-menu creation refuse to overwrite existing files.
- **Copy-editing fallback:** If guarded read/write is unavailable or out of scope, the viewer loads a temporary editable copy (up to 8 MiB via Better Sidebar's raw file route) so you can still edit and download `.drawio` XML.
- **Opt-in recovery:** Browser session recovery and viewport restoration (page index & zoom) are available without automatic workspace writes.

### Export Options

| Export Target | Behavior & Limits |
| :--- | :--- |
| **PNG** (`Xuất → PNG vào workspace` / Download / Copy) | Renders with a **48 px white safe margin** (`.drawio` XML and PDF rendering are unaffected). Workspace export creates a new sibling file and refuses existing filenames. |
| **SVG** (`SVG vào workspace` / Download) | Workspace export accepts only a **strictly passive SVG subset** and creates a new sibling file; complex or active SVGs are rejected (use PNG instead). |
| **PDF (Current Page)** (`Xuất → PDF A4`) | Local raster A4 PDF fitted to portrait or landscape. |
| **PDF (All Pages)** (`PDF tất cả trang` / `PDF vào workspace`) | Local raster A4 PDF up to **30 pages** (32 MiB aggregate image cap; **8 MiB** Host limit for workspace PDF). Vector PDF is not supported. |
| **XML** (`.drawio`) | Native Draw.io XML import and download. |

---

## Style Studio

Open **Style** to open the right-side inspector (or compact mobile bottom panel; use **Rộng hơn** to collapse temporarily):

- **Default Preset:** Fresh preferences and new blank documents default to **Soft Pastel Explainer** (white canvas, grid off, free canvas), alongside 8 other presets including *Soft Pastel Workflow*. Existing populated diagrams are never auto-restyled on open.
- **Apply Modes:** `Semantic` (default), `Uniform`, `Keep Colors`, and `Colors Only`.
- **Live Preview & Comparison:** Automatic debounced raster preview in the inspector, plus **Xem trước** for a side-by-side synchronized zoom/pan PNG comparison before applying.
- **Undo-Safe Transactions:** Applying styles to selected elements or the current page uses native graph-model transactions that preserve geometry and support undo (locked/hidden/special shapes are skipped). Applying to all pages asks for confirmation and creates a guarded snapshot.
- **Personal Palettes:** Save named favorites, extract styles from a selection, set a new-document default, and import/export presets as JSON.

---

## AI Studio

- **Explicit Consent:** AI requests clearly disclose the selected configured provider/model and whether current diagram XML is included. No model tools or direct filesystem writes are granted.
- **Session Context (`AI → Lấy ngữ cảnh phiên DSH`):** Fetches up to **6 recent user/assistant text messages** from the current live session (no system messages or tool results), lets you edit the text, and sends it only after consent.
- **Safe Review:** Use the compare button to open two isolated read-only previews. Proposals are never written to your draft or workspace until you explicitly apply and save.

---

## Architecture & Security

<details>
<summary><strong>Project layout, routing, and security boundaries</strong></summary>

```text
dsh-drawio/
├── lib/
│   ├── index.js            # DSH plugin entry & Host capability registration
│   ├── client.js           # Built client bundle (generated from src/client.js)
│   ├── editor-resource.js  # Isolated local asset serving (blocks WEB-INF/META-INF)
│   ├── editor-bridge.js    # Origin/source-validated iframe bridge
│   ├── editor-host.js      # Host editor lifecycle
│   ├── session-route.js    # /dsh-drawio/runtime-session GET/POST handler
│   ├── workspace.js        # Version-guarded workspace read/write operations
│   ├── ai.js               # Consent-gated AI proposal handler
│   └── pdf.js              # Bounded local raster PDF builder
├── src/
│   └── client.js           # Better Sidebar / Studio client UI source
├── scripts/                # Build, archive fetch/verify (editor-archive.mjs), tests, smokes
├── docs/                   # MASTER_PLAN, ROADMAP, DESIGN_CONTRACT, PROGRESS, UPSTREAM
├── cordis.patch.yml        # DSH bundle patch
└── editor-lock.json        # Pinned Draw.io release URL, size, and SHA-256
```

- **Authenticated routing:** Uses `/dsh-drawio/runtime-session` (`GET` boots the local runtime; `POST` executes guarded workspace operations and returns `X-DSH-Drawio-API: 1`).
- **Strict isolation:** Rejects unknown iframe origins/sources and malformed events; no credentials or workspace API tokens cross the bridge.
- **Safari & Cloudflare resilience:** Disables upstream PWA, opts entrypoint scripts out of Rocket Loader, sets `no-transform` on assets, and retries known startup scripts once.

</details>

---

## Development

```sh
npm test                 # Run all Node built-in unit tests
npm run build            # Rebuild lib/client.js from src/client.js
npm run editor:fetch     # Download & verify pinned draw.war
npm run editor:verify    # Verify cached archive integrity
npm run editor:prepare   # Stage archive review & inventory in .editor-cache/
npm run editor:smoke     # Chromium / WebKit editor smoke test
npm run editor:client-smoke  # Client UI smoke test
```

For architecture decisions, gates, and implementation progress, see:
- [`docs/MASTER_PLAN.md`](./docs/MASTER_PLAN.md)
- [`docs/DESIGN_CONTRACT.md`](./docs/DESIGN_CONTRACT.md)
- [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- [`docs/PROGRESS.md`](./docs/PROGRESS.md)
- [`docs/UPSTREAM.md`](./docs/UPSTREAM.md)

---

## Current Status

This plugin is currently in **alpha (`0.2.0-alpha.20`)**. Core editor hosting, unit tests, and Chromium/WebKit CI fixtures are active, while full manual acceptance on **real DSH Desktop, mobile Safari, and Cloudflare-proxied deployments** remains pending.

---

## License & Attribution

- **Plugin code:** [MIT License](./LICENSE).
- **Upstream Draw.io (`v32.8.3`):** [jgraph/drawio](https://github.com/jgraph/drawio) ([Embed Mode Reference](https://www.drawio.com/docs/reference/embed-mode/)). Draw.io and diagrams.net marks belong to their respective owners.
- **Bundled upstream assets:** Retain their individual license terms (including `templates` under CC BY 4.0, `libavoid-js` under LGPL 2.1, and image/shape/stencil notice restrictions). See [`docs/UPSTREAM.md`](./docs/UPSTREAM.md) before redistributing extracted assets.
