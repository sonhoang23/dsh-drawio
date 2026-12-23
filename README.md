# DSH Drawio

Independent Draw.io integration for DeepSeek Harness, not based on older diagram plugins.

## Local editor candidate (v0.2.0-alpha.1)

From the linked plugin checkout:

```sh
npm run editor:fetch
npm test
npm run build
```

The first command acquires and verifies the exact upstream WAR (54.5 MB). No engine process, additional port, hostname or Cloudflare configuration is needed. No upstream binaries are committed; after acquisition the editor uses local assets only. If the archive is absent or invalid, Studio fails closed instead of opening a third-party editor.

Install from the parent directory (existing linked installations can pull and restart):

```sh
dsh plugin --profile web add ./dsh-drawio
dsh --profile web
```

Open **Drawio Studio** from Better Sidebar. The panel automatically requests a local editor session and opens the pinned editor, without the trial consent screen. It currently supports blank diagrams, local XML import and .drawio download; workspace writing, multiple documents, mobile acceptance and release compliance are not complete. Real DSH desktop, mobile and Cloudflare acceptance remain pending.

## Development and asset review

```sh
npm test
npm run build
npm run editor:verify
npm run editor:prepare
```

Node.js 22+ required. CI verifies the pinned archive, tests the Host capability and exercises actual upstream XML load/export in a Chromium fixture. The fixture is not a production engine. See docs/PROGRESS.md and docs/DESIGN_CONTRACT.md for gates.

## Sources and attribution

Editor upstream: https://github.com/jgraph/drawio, https://www.drawio.com/docs/reference/embed-mode/ . Draw.io and diagrams.net marks belong to their owners. Plugin code MIT; upstream code/assets retain their individual terms. See docs/UPSTREAM.md for pin, notices and outstanding redistribution review.

### Workspace preview candidate
On a compatible Better Sidebar host, `.drawio` can be opened through its registered `fsRead` viewer; `.drawio.xml` detection requires host sniff/dispatch support. The editor loads a temporary editable copy and downloads it explicitly; it does not save changes to the original workspace file. Host dispatch and multiple-tab behavior still require real DSH QA.

### Guarded workspace editing
For compatible DSH Hosts with native fs.writeBytes and a live workspace-write session, the workspace viewer reads an opaque version and supports Save, Save As in the same directory, folder-menu create, and explicitly enabled autosave. If the Host rejects the scope, it falls back to editing a copy. Save conflicts never intentionally overwrite the stale version. Actual installed DSH write acceptance remains pending.

## Candidate v0.2.0-alpha.3

- The workspace editor uses authenticated native DSH fs version guards, requires an active owner session and a workspace-write policy, and falls back to copy editing when the required read capability is unavailable.
- Save As and directory creation are exclusive creates; version conflicts preserve the draft. Browser session recovery is opt-in. PNG, restricted passive SVG, XML export and a DSH model proposal panel are available as candidates.
- AI requests explicitly disclose the selected configured provider/model and optionally current diagram XML; no model tools or direct filesystem writes. Apply a reviewed proposal to the draft, then save explicitly.
- No new runtime package dependencies or new ports. Existing linked installations need `git pull --ff-only` and a DSH restart; `npm run editor:fetch` is necessary only if the pinned archive is absent.


### Document export and appearance (alpha.5)
- **Xuất → PNG vào workspace** creates a new sibling image; it refuses an existing filename and is bound to the observed workspace root. SVG/XML downloads remain available.
- PNG downloads, Copy PNG, preview and PNG-to-workspace add a 48 px white safe margin after render; the .drawio XML and PDF page rendering remain unchanged.
- **Xuất → PDF A4** creates a local raster PDF of the current page, fitted to portrait or landscape A4. No remote conversion, vector or multi-page PDF export.
- **Tài liệu → Ảnh xem trước** renders a current-page preview on demand. **Mẫu Draw.io** uses the pinned editor's built-in chooser; availability depends on local assets.
- **Cài đặt → Theme → Theo DSH** follows DSH's resolved theme. Dirty editor reloads are deferred to protect changes.
- The AI compare button opens two isolated read-only previews; the proposal is not saved until explicitly applied and saved.

- **AI → Lấy ngữ cảnh phiên DSH** fetches up to six recent user/assistant text messages from the current live session, shows editable text, and only passes it to the chosen provider after consent. No system messages or tool results.
- Workspace view restoration remembers the last observed page index and zoom within the browser session. Pure pan or page changes that emit no supported event are not captured.

- **PDF tất cả trang** exports up to 30 pages as local raster A4 PDF (32 MiB aggregate image cap); vector PDF is not claimed. **SVG vào workspace** accepts only a strictly passive SVG subset and exclusively creates a sibling; complex or active SVG is rejected, use PNG.

- **Công cụ** exposes native Draw.io zoom, shape picker, undo/redo, selection delete, page and custom XML shape actions. The document panel height is configurable in Settings. Viewport scroll/zoom/page metadata is observed within the pinned isolated editor and stored per workspace/browser session.

- **PDF vào workspace** exports the complete diagram to a new sibling PDF (8 MiB Host limit); Host builds the PDF from validated bounded JPEG pages and refuses overwrite.

- If a Draw.io file contains a long embedded-image line, the native versioned workspace read bypasses CodeMirror's text line guard. If the guarded route fails, the viewer can read complete XML (8 MiB max) through Better Sidebar's existing authenticated raw file route, as a copy only. A 404/405 warning means the guarded route is unavailable or rejects the method; verify Host startup/restart and request routing before relying on workspace saves.

### Workspace routing (alpha.11)
The browser uses the existing authenticated editor bootstrap URL `/dsh-drawio/runtime-session`: GET opens the local runtime; POST performs the existing guarded workspace operation. The separate `/dsh-drawio/workspace` POST remains for older client bundles. No unguarded writes, static-ticket API forwarding, or new port. After pulling, fully restart the DSH Host (not merely the browser) and reload the page. Inspect the runtime-session POST response for `X-DSH-Drawio-API: 1`; an empty 404/405 without that marker indicates a stale/unregistered Host route, not a successful save. Existing copy-only fallback remains available when guarded read fails.

### Safari / Cloudflare compatibility candidate (alpha.12)
Local runtime explicitly disables upstream PWA, marks entrypoint scripts to opt out of Rocket Loader, sets no-transform on assets, retries known startup scripts once, and reports a bounded error in the studio. WebKit iPhone-emulated CI supplements Chromium; physical Safari/Cloudflare remain a manual acceptance gate. Pull, restart the Host, and reload Safari. If initialization still fails, send the Vietnamese Studio error (not a full runtime URL containing the asset ticket). No Cloudflare changes are required by the plugin.

### Style Studio (alpha.13 candidate)
Open **Style** to choose a preset, preview a sample, adjust stroke/font/rounding and curve, and apply to selected nodes/edges or the current page. Native graph-model transaction retains geometry and supports the editor's undo mechanism; locked/hidden/special shapes are skipped. Last settings are remembered locally. Historically Soft Pastel was the initial panel preset; see alpha.20 below for the new default. Full-document application, actual diagram preview and advanced preset features are planned. Real runtime QA pending.

### Style Studio extended (alpha.14 candidate)
Advanced preset tools support personal palettes, named favorites, JSON portability, selection extraction and new-document default. Preview actual snapshots; apply all pages with confirmation (native undo history resets; guarded snapshot restore before further edits). Native page/selection undo remains. AI receives the chosen style through normal consent. Selected sibling grid is a separate layout command. Actual runtime QA pending.

### P10 — Style Inspector (alpha.16 candidate)
Style opens a right inspector or a compact mobile bottom panel. Choose presets from visual cards, customize properties and manage personal presets in separate tabs. Semantic (default), Uniform, Keep Colors and Colors Only modes are available. Automatic preview computes a detached snapshot; use **Xem trước** for the native PNG comparison (no visible editor chrome), zoom/pan together, then apply explicitly. Layout is under Tools. Real browser QA pending.

Alpha.17 adds automatic actual raster preview in the inspector with debounce and invalidation of obsolete replies; comparison has its own synchronized zoom/scroll (not the exact live editor viewport). No external renderer or automatic workspace writes.

Alpha.19: Style requires matching Host/client protocol. After updating, fully stop and restart DSH and reload browser tabs; mismatched runtime is reported explicitly. Preset selection with instant preview opens the canvas comparison. Use **Rộng hơn** to hide the inspector temporarily; toolbars scroll horizontally when narrow.

### Soft Pastel Explainer (alpha.20)
The default for fresh Style Studio preferences and new blank documents (including folder-menu creation) is **Soft Pastel Explainer**. The nine presets include the legacy Soft Pastel Workflow palette. Explicit saved preferences and new-document overrides win; opening an existing populated diagram does not restyle it. AI Studio uses the selected/default palette and creation-only topology guidance; applying a preset still changes styles, not layout or geometry. New blank canvas: white, grid off, free canvas. Design source: [Soft Pastel Explainer Design System v1.0.0](https://github.com/sonhoang23/oh-my-data/blob/main/.agents/skills/references/soft-pastel-explainer.md). Actual DSH/browser QA pending.
