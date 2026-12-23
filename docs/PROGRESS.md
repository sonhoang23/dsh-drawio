# PROGRESS — 2026-12-11

## Repository
- Sole target: `sonhoang23/dsh-drawio`, branch `main`.
- No code taken from or changes made to previous personal diagram repositories.

## P00 — IMPLEMENTED
- Verified DSH bundle `dsh.bundle.patch` contract and `dsh.client` declaration, and the `main` / `sidebar.panellist` slots against official DSH sources.
- Read official Draw.io JSON embed protocol and DSH plugin asset and workspace-file service references.
- Created independent master plan, roadmap, security contract, upstream references and project rules.

## P01 — CODE COMMITTED; REAL DSH ACCEPTANCE PENDING
- Installable DSH profile bundle and prebuilt `lib/client.js` browser module.
- Dedicated Drawio sidebar and editor main panel.
- Explicit opt-in before loading third-party `embed.diagrams.net` iframe.
- JSON protocol handshake: `init`, `load`, `autosave`, `save`, XML `export`.
- New/open XML documents and download .drawio; no workspace writes.
- Origin and source checks; XML size cap; basic DOCTYPE/ENTITY rejection.
- Responsive panel, unsaved-change warning, rebuild script, Node tests and CI workflow.

## Verification evidence
- Remote Git branch head after push: `8afe939e182253d9c841a887097fe2b72920239b`.
- Connector-backed JavaScript preflight: successful source parsing, generated bundle module registration, XML acceptance/rejection, exact message origin/source matching, and byte-for-byte build-output reconstruction.
- No GitHub Actions runs were visible immediately after the push; **CI PASS is not claimed**.
- `npm test`, installation in a running DSH Web profile, browser rendering, mobile and Cloudflare behavior have not yet been exercised in this environment.

## P02–P04 — NOT STARTED
- DSH packaged client asset route currently supports images/fonts, not arbitrary Draw.io HTML/JS. Validate a pinned static-editor deployment on the existing DSH listener without an additional port/tunnel; audit licenses and sandbox boundaries.
- Add Host-scoped workspace file read/write only with an authenticated, atomic, revision-checked save contract. Built-in `workspaceFiles` Remote is read-only.
- Verify Android, iOS Safari and desktop, including iframe/CSP, file downloads and unsaved-change recovery. Current upstream browser support must be checked before promising iOS 17 compatibility.

**POC limitation:** the editor is remote and requires an explicit consent click; it is not offline and never saves files directly into DSH workspace.

## v0.1.2 — frontend registration hardening
- Use explicit default export conditions for host and browser entry resolution, restore informational UI dependency edges, and use generator registration for both slots.
- Add package-scoped arrival, materialization, apply and slot registration diagnostics; test executes both slot factories rather than merely recording injection names.
- Connector preflight executed generated bundle and both slot factories successfully. Exact alpha.4 source tag unavailable; runtime acceptance and Node CI remain pending. Root cause is not yet confirmed.

## v0.1.3 — Better Sidebar Start / More integration
- User screenshot after v0.1.2 still lacks Drawio in the Better Sidebar workbench. Read-only inspection of the installed Better Sidebar family and Mermaid Studio confirms Start/More extension tabs use `betterSidebar.registerTab`, distinct from core `sidebar.panellist`.
- Register a visible Drawio Studio extension tab through the optional Better Sidebar service, with lifecycle disposal; retain the core panel for other layouts. No other repositories changed.
- Mock registration and disposal passed; real DSH runtime and CI not yet verified. POC remains online-only and download-only.

## 2026-12-12 — roadmap expansion / P02 started
User confirmed v0.1.3 Studio entry opens and approved expanded roadmap. Full editor functionality is not yet accepted. P02 upstream discovery: latest release observed v32.8.3, asset draw.war; candidate only, not approved for shipping. Need inspect license, archive integrity, browser support and isolated serving before activation. P03–P08 backlog.

### P02 checkpoint — pinned acquisition
Implemented explicit archive acquisition and verification using GitHub release asset SHA-256 and exact byte count. No automatic install or activation. Archive extraction, license inventory, sandbox and real runtime tests remain pending. Script syntax reviewed; network download and Node execution not performed in connector environment.

### P02 — archive staging and inventory
- Added bounded ZIP/WAR parser, traversal/alias/symlink/overlap rejection, per-entry CRC verification and SHA-256 pin verification before extraction. Review-only staging preserves assets and generates a digest and license-candidate inventory; no route or activation yet.
- Previous checkpoint CI succeeded (48912428006); release metadata matches lock. New archive regression tests added; JavaScript syntax and exact browser bundle reconstruction checked before commit. New Node CI results must be checked separately.
- Actual WAR staging, complete third-party license review, sandbox transport and DSH runtime acceptance remain pending. ENG-03/07 and SEC-01 partially implemented; no task marked complete prematurely.

### P02 — real upstream artifact verification in CI
Added a separate push-only CI job that fetches the pinned WAR, runs bounded staging, prints license candidates, and retains only the inventory as a short-lived artifact. The actual archive and extracted editor are not uploaded or served. Results pending until this workflow completes.

### P02 — real archive result and CI correction
Run 48913349400: Node tests, build, bundle consistency, actual download, SHA-256/size verification, extraction and inventory all passed. Actual v32.8.3 archive contained 3,356 files and six license candidates (one SVG is a false-positive filename). The sole failed step was artifact upload due to GitHub account artifact-storage quota. Replaced the upload with a job summary and logs; no account settings or older artifacts changed. See UPSTREAM.md for initial license review.

### P02 — restricted static resource candidate
Implemented and added regression coverage for a version/digest-bound, read-only Fetch resource matching DSH's documented WebResourceRoute interface. Only enumerated static asset paths/types are returned; internal WAR metadata and arbitrary HTML are rejected. The index fails closed unless explicitly supplied by an audited caller. Candidate responses use an opaque sandbox policy, prefix-bound CSP and opaque-origin CORS without credentials. No Host registration or browser activation yet: the local MessageChannel transport, upstream asset dependency coverage and Cloudflare/DSH source admission still need integration and runtime testing. Previous CI 48913559893 passed both Node/build and real WAR jobs.

### P02 — local MessageChannel and real browser candidate
Implemented a nonce/source/opaque-origin-checked transferred MessagePort bootstrap ahead of the pinned upstream bootstrap. Parent commands avoid wildcard Window.postMessage and the child feeds the documented embed handler. Added unit tests and a real Chromium test fixture using the pinned WAR and candidate resource; it exercises init/load/XML export and attempts to read the parent DOM, storage and unrelated same-deployment path. The fixture uses an ephemeral listener only in CI; production Host registration and client switch remain disabled. Previous CI 48913838505 passed. Browser results pending; do not claim isolation until observed.

### P02 — DSH Host adapter and static-only capability
Chromium fixture run 48914121813 passed real Draw.io init/load/XML export, parent DOM/storage isolation and blocked unrelated fetch; zero external requests. Upstream DSH source rejects Origin:null and cross-site on ordinary routes and supplies a placeholder request URL (`http://x`). Added `mxgraph` static root and a scoped Host adapter: normal authenticated exact route issues a bounded, random, authority-bound eight-hour static-asset ticket; documented request middleware serves only pinned read-only resources under that ticket namespace, without forwarding credentials or accessing any workspace/API. Normal DSH admission remains unchanged for all other paths. Candidate route registered on existing webServer; browser UI switch and actual DSH/Cloudflare tests remain outstanding. Node Host tests pending CI.

### P02 — local-only Studio activation candidate (v0.2.0-alpha.1)
Switched the browser panel to automatic authenticated runtime-session acquisition and local-only iframe. Removed third-party embed and trial screen, require the pinned local archive, use nonce/source/origin-checked MessagePort commands, reject re-navigation, guard outstanding XML exports and perform browser XML parsing and byte limits. Retain import/new/download and dirty warning. The pinned WAR must be acquired once in the linked checkout (`npm run editor:fetch`); no startup download or external fallback. Previous Host adapter CI 48914702371 passed. This release candidate is not yet actual DSH/Cloudflare/mobile acceptance and no workspace writes are enabled. P02 tasks have candidate implementation, not completion; P03–P08 remain gated.

### P02 CI verified; P03 host-provided read candidate
Run 48914943529 on 3d59c033 passed Node tests, build, bundle consistency, pinned archive acquisition/preparation and real Chromium smoke. Actual DSH deployment remains unverified.

Read-only inspection of Better Sidebar v0.34.0-alpha.4 public file viewer contract confirms registerFileViewer and fsRead content/size/largeFile/mtimeMs props. Added optional viewer registration for .drawio with a compound-extension detector, input validation, workspace-provided text loading, session/path-keyed editor instances and a clearly marked editable temporary copy with download only. No filesystem endpoint, workspace write or credential is added. Registration disposal is tested. Compound-extension automatic dispatch depends on the host invoking detect; real host acceptance is pending.

Better Sidebar's raw write route has expectedMtimeMs, but that alone does not establish the required atomic revision comparison, workspace fence and exclusive create guarantees for this plugin. Original save, Save As, create, autosave and recovery remain disabled/backlog. No source copied from another Drawio repository. P03 partial; P04–P08 remain gated. New CI pending.

### P03 — guarded DSH filesystem backend
User confirmed local editor interface visible after pulling 7d498112; CI 48915507329 passed. Source review of DSH master confirmed fs.writeBytes atomic guarded create/replace, fs.contains, lstat and session sandbox policy. Implemented owner-only authenticated workspace route with live session root resolution, path/symlink checks, bounded reads, opaque version and create/replace guards. Enforces DSH workspace-write policy; refuses remote/unsupported scopes where containment cannot be established. No browser write controls yet. Host XML admission is bounded root/DTD validation, not a full parser; browser must parse before submission. Actual installed DSH API compatibility remains pending. Tests added; CI pending.

### P03 — guarded workspace UI
Workspace viewer obtains a native versioned snapshot; Save, editor Save, Save As (exclusive sibling), folder create and opt-in debounced autosave use the authenticated DSH filesystem route. Original version updates only on confirmed save; conflicts retain drafts and disable autosave. Download remains independent; unsupported hosts fall back to a labeled editable copy. Better Sidebar toolbar status is reported through its documented callbacks. New tests and regenerated bundle; real DSH write and conflict QA pending. No task is claimed fully accepted.

### P03 recovery and P04/P05 shell improvements
Added bounded per-session/path in-memory draft recovery, optional browser sessionStorage recovery across reload, stale-version draft download rather than adopting a fresh baseline, and recent-file registry. Added full-window mode, 44px controls, preference panel with persisted editor locale/theme and format inspector visibility, and parent Ctrl/Cmd+S. Workspace recovery is not a guaranteed crash-safe disk journal; native close veto and real mobile gestures remain pending. Editor translations use pinned upstream locale parameters; parent UI is still Vietnamese. DSH real runtime tests and CI pending.

### P06 — upstream image exports and keyboard isolation
Exposed PNG and SVG export through the pinned upstream protocol, plus best-effort PNG clipboard and XML download. PNG validates signature and bounded data; SVG refuses active/external content rather than embedding it in DSH. Complex HTML-label SVGs can be rejected; PNG is the fallback. Extended real Chromium smoke to request PNG and SVG in addition to XML. Restricted parent keyboard shortcut to the focused editor root so parked tabs cannot all save simultaneously. New CI pending. PDF and workspace image export not enabled; no claim of device clipboard support.

### P03/P08 — bind writes to the observed workspace and validate XML structure
All four preceding CI runs passed, including PNG/SVG smoke 48916645292. Added an opaque root-binding digest to versioned read/save and relative create, preventing a live session directory change from redirecting an old draft. Draft keys include root identity. Added restricted, bounded, non-expanding Draw.io XML structural validation on Host (ASCII element/attribute names, quoted attributes, predefined/numeric entities, comments/CDATA, max nesting; no DTD or arbitrary PI). Unsupported XML profiles fail closed rather than silently write. Added tests for malformed XML, root changes and missing tokens. This is not a general-purpose XML parser or validation of compressed page internals. CI pending.

### P07 — DSH native model proposal candidate
Added owner-only authenticated AI catalog and one-shot proposal endpoint via documented ctx.llm.listProviders/listModels/stream. Explicit model and consent, bounded prompts/context/output, no tool schemas or filesystem writes, terminal-success and XML gates. UI supports generate/edit/analyze and conversion prompts from pasted Markdown/Mermaid/mindmap/source; shows before/after XML and requires explicit apply to draft with stale-draft check. This is a textual preview, not a rendered side-by-side graph diff. No automatic DSH conversation/source context collection; compressed diagram understanding, model availability and installed runtime need real QA. Node mock tests added; CI pending. Prior root-binding and XML CI 48916795467 passed.

### P05/P06 — document menu and native read-only mode
Fixed the generated bundle newline mismatch from CI 48917024076 (Node tests and editor browser fixture passed; build-consistency check failed). Added explicit upstream load.readOnly, workspace template loading with root-binding and confirmation, exclusive sibling duplicate, XML paste and scoped recent-file menu. No original template file is modified. All code remains in dsh-drawio. Actual DSH runtime and CI pending.

### P08 — production client browser acceptance fixture
Added browser test using actual built React client, actual pinned editor runtime, Host ticket adapter and guarded workspace API over a fake DSH fs provider. Exercises desktop and 390px touch/mobile Chromium emulation, save, Save As, stale-version rejection and full-window layout. This is not actual Android Chrome or iOS Safari and does not prove installed DSH fs version or Cloudflare compatibility. Test-only React/browser dependencies are pinned in CI; no production dependencies or additional server. Tightened read-only controls. CI results pending.

### P08 client fixture follow-up
Run 48917287350 passed Node/build and independent editor XML/PNG/SVG/isolation smoke, but production client fixture timed out waiting for ready. Removed unnecessary handshake-vs-iframe-load ordering dependency: retain the nonce-validated port on either arrival order and begin only after frame load, init and handshake all arrive. Added bounded diagnostics to the fixture; root cause still to be confirmed by CI. No ready claim until the test passes.

### P04/P08 — export correlation and zoom preference
Upstream pinned EditorUi creates export replies containing the incoming `message`; use per-request random dshRequestId plus document epoch/format to reject stale exports, including after timeout. A 20s bounded export wait surfaces errors, and document replacement is blocked during pending operations. Added session-scoped zoom capture through documented load.zoomEvents/createLoadMessage scale and restore via load.scale. Pan/page persistence and cross-reload zoom still pending. Real client smoke remains the acceptance gate.

### P08 fixture diagnostics and encoding correction
Run 48917480788 showed the production client actually ready with no JS errors, external requests or HTTP errors. The fixture root HTML was served without a UTF-8 charset, causing Vietnamese literals to decode as Windows-1252 and the localized locator to time out. Specify UTF-8 in headers/meta, keep strict localized locators and verify the expected diagram node whether XML is compressed or uncompressed. No security relaxation or skipped checks. CI rerun pending.

- CI 48917686413: UTF-8 fixture correction verified; desktop Save, Save As, compressed XML round-trip and stale-version rejection passed. Fullscreen assertion compared against an earlier canvas before the conflict banner; fixture now models a constrained host panel and checks actual expansion immediately before/after fullscreen. Mobile rerun required.

### P03–P07 — alpha.4 follow-up candidate
Baseline push CI 48917894997 on 2ba532af passed. Added root-bound exclusive PNG export to the workspace using the same fs policy and containment guard; binary data is bounded and signature/IHDR checked (not a full PNG decoder). Added on-demand current-page PNG preview (not directory thumbnails), built-in upstream template chooser via nonce-bound port and correlated callback with draft/epoch checks, explicit upstream pages mode, mobile horizontal toolbar and fit canvas action. AI proposal comparison can open two independent read-only local editor frames, without replacing or saving the original diagram. New PNG guard and browser fixture coverage; generated bundle regenerated. New CI and actual DSH/mobile/Cloudflare/model verification pending. Native close veto, DSH theme/context API, persistent pan/page state, custom shapes, PDF and real touch/release acceptance remain open. No new engine, ports, remote fallback or broad iframe privileges.

### P04/P06/P08 — alpha.5 follow-up candidate
Alpha.4 CI 48920532113 passed Node tests, bundle build parity, upstream browser isolation and production client workspace fixture (including exclusive PNG export). Verified DSH ui-layout ThemePresenter source in sonhoang23/deepseek-harness-1 master: html.style.colorScheme and body[data-ds-dark-theme] reflect resolved palette. Auto preference now follows that projection; parent palette updates immediately, editor reopens only when clean and idle. Added local current-page A4 raster PDF (no remote export, no vector/multi-page claim), bounded JPEG conversion and xref unit tests, multi-page XML round-trip fixture and thumbnail/PDF browser checks. Source reviewed Better Sidebar fork service.ts: closeTab returns void, descriptor.onClose runs on close, no beforeClose/canClose veto in registry; do not monkey-patch host internals. Native close veto remains blocked on supported host contract. Real DSH, theme change runtime, mobile hardware, Cloudflare and model acceptance still pending. New CI pending.

### P04/P07 — alpha.6 follow-up candidate
Alpha.5 CI 48920904038 passed both jobs including production browser fixture, multi-page preservation, local PDF download and thumbnail. DSH core session documentation establishes sessions.get and deriveMessages; added explicit current-session context retrieval, bounded to six recent direct user/assistant text messages, excluding system prompts, injected context, tool calls/results and attachments. The user reviews/edits context before model consent; the context fetch itself does not call an LLM. Missing live session fails closed. Viewport scale and zero-based page index captured from supported upstream load/zoom/fit/autosave/image export events; scoped by session/workspace token/path in sessionStorage, restored using pinned upstream page URL option and load scale. Pan and page switches without an emitted event are not captured; no document bytes are persisted by viewport logic. Added Node tests; new CI pending. Real DSH/Cloudflare, physical mobile, native tab close veto, PDF vector/multipage, directory thumbnails, custom shapes and licensing distribution review remain open.

### P06/P08 — alpha.7 multi-page export candidate
Alpha.6 CI 48921172273 passed both jobs. Added all-page local raster PDF (up to 30 pages/32 MiB of JPEGs, sequential correlated pageId PNG requests; no reload of active XML), guarded by observed draft identity and document epoch. Upstream v32.8.3 source confirms pageId export with temporary graph for non-current pages; no supplied XML to avoid setFileData side effects. Added strict passive SVG sibling creation with host-side structural tag/attribute allowlist, namespace, URI, entity and CSS escape checks, existing root and exclusive write policy. Unsupported SVG fails closed; use PNG. Added PDF xref/page tests, malicious SVG tests and two-page PDF browser fixture. New CI pending; native host veto, actual DSH/device/Cloudflare/model tests and license distribution gate still open. No external service or broader iframe rights.

### P04/P05/P06 — alpha.8 native controls and viewport candidate
Alpha.7 CI 48921817820 passed. Added narrow allowlisted upstream invokeAction bridge for shapes picker, custom XML shape creation/edit, undo/redo, zoom, selection delete and page operations. Exposed horizontal quick controls and adjustable document tool panel height. Pinned EditorUi.createLoadMessage hook attaches scroll, view scale/translate and editor pageSelected listeners inside the isolated frame, emitting nonce-bound numeric view state to exact parent origin; restores through upstream load.scroll and page URL. No arbitrary action forwarding or filesystem credentials. Actual touch gestures and native action/dialog behavior need acceptance; browser test coverage remains limited. New CI pending. Native host close veto, persistent custom libraries, PDF workspace, physical device/Cloudflare/model QA remain open.

### P06/P08 — alpha.9 workspace PDF candidate and explicit viewport test
Generate PDF on Host from bounded JPEG page data, never arbitrary caller-supplied PDF syntax. Validate JPEG SOF dimensions, byte limits, root token, extension and exclusive create; preserve fixed PDF structure, add browser/Host generator parity and workspace tests. Added full two-page workspace PDF smoke plus explicit nonce-bound scroll metadata and native Zoom+ test on desktop/mobile Chromium. CI pending. JPEG checks are structural, not a full decoder. Native close veto and per-file tree thumbnails lack a supported Better Sidebar contract; actual physical mobile/Cloudflare/model and redistribution approval remain external release gates.

### P03 — alpha.10 long-line Draw.io read fallback
User reported Workspace HTTP 405 plus size-limit notice opening personal/Workflow_Ads_AI.drawio. Repository inspection found 254,498 UTF-8 bytes, maximum line 173,581 characters, embedded data images. Better Sidebar editor-limits.ts uses 20,000-character line guard (first 64 KiB), distinct from Drawio 8 MiB size limit. On guarded workspace read failure, use existing authenticated Better Sidebar raw file route for a complete bounded UTF-8 read, validate XML, and open copy-only without original write controls. Never fallback on explicit 401/403. Resolve API/runtime URLs via the supported same-origin Better Sidebar hostRouteUrl service to preserve proxy prefixes. HTTP 405 actual source remains unverified without user's live network response or Host startup log; no relaxation of guarded saves or claim that live route is fixed. Alpha.9 CI 48922258948 passed. New CI pending.

Added real Chromium fixture for synthetic 173,581-character XML line with guarded workspace endpoint returning 405, authenticated raw file response, copy-only UI and no workspace writes. Tests use synthetic data, not the user's diagram contents.

### P03 — alpha.11 route registration and shared authenticated carrier
User observed empty GET 404 and POST 405 on /dsh-drawio/workspace, consistent with the upstream frontend fallback on an unmatched route. Exact deployed Host activation/version is not observable remotely. Alpha.10 CI 48927816420 passed. Use the established editor bootstrap URL for authenticated POST workspace requests as well as GET runtime issuance; preserve old route for existing clients, owner admission, version guard, draft recovery and isolation. Add route registration/disposal and HTTP method/admission unit tests, response marker and client smoke against a deliberately absent legacy workspace route. The real installed Host still requires a full restart and user acceptance; no claim that a stale process is updated remotely. New CI pending.

### P05/P08 — alpha.12 Safari startup and proxy compatibility candidate
User confirms desktop works after alpha.11 (CI 48929363574 passed); iPhone Safari via Cloudflare shows the upstream stack-only PRE before the editor initializes. Draw.io v32.8.3 App.main displays this on initialization or deferred script failure; screenshot lacks exception message and exact asset, so root cause is not yet confirmed. Prevent optional intermediary HTML/JS transforms via no-transform and Rocket Loader opt-out, explicitly disable upstream PWA inside the opaque iframe, retry only the three pinned deferred scripts once on load error, surface nonce-bound sanitized startup error codes and extend the startup timeout for mobile networks. No changes to workspace API or sandbox. Add real WebKit engine iPhone emulation to CI (local HTTP fixture, not physical iOS or Cloudflare) and inject a one-time failed deferred script in the isolated browser smoke. CI and physical device acceptance pending.

### P09 — Style Studio first candidate (alpha.13)
Eight presets, semantic colors for basic shapes, responsive panel, sample preview, stroke/font/rounding/curve controls and browser preferences. Native graph model transaction for current page/selection, passive allowlisted values, locked/hidden/special shape exclusions. Uses existing autosave event and normal guarded workspace save. Tests added; connector source/bundle assembly only, Node CI and actual editor/browser acceptance pending. Actual diagram preview, full-document apply, custom presets, extraction, AI/default style lock and auto layout remain planned.

### P09 extended candidate (alpha.14)
Detached uncompressed multi-page snapshot transform, isolated before/after preview and explicit full-document application with guarded snapshot restore (native history resets). Custom palette, local named presets/favorites, JSON import/export, selection extraction, new-document native defaults, AI style context and separate selected sibling grid layout. Alpha.13 unit job passed; archive job failed installing WebKit (48944068242). Alpha.14 tests added; browser and DSH/device/Cloudflare acceptance remain pending. Grid is not hierarchical routing. No new runtime dependency or route.

### P09 QA hardening (alpha.15)
Confirmed alpha.13 real Chromium editor + desktop/mobile client fixtures passed; WebKit installation failed because ubuntu-latest now selects Ubuntu 26.04, unsupported by pinned Playwright 1.56.1. Pin CI runner to Ubuntu 24.04; retain WebKit acceptance tests. Extend production client fixture to apply Soft Pastel, create actual snapshot preview (desktop), then verify persisted native fillColor; no physical device claim. Snapshot preview carries selected page, stale document restore cleared, grid respects locked/hidden ancestors. CI for this revision pending.

### P10 engine checkpoint
User reported overlapping Style Studio and identical preview on roadmap-relationships.drawio page 02. Read-only source review found 60 vertices (59 colored default shapes), 58 edges. Pinned default stylesheet uses shape=label, previously excluded. Alpha.15 CI also failed because native Apply changed zero cells. Add label support, semantic hue remapping, uniform/keep/colors modes, relative font sizes and counts; preserve shape/geometry/terminal and skip protected/special cells. Regression for default labels and grouped colors added. User roadmap not modified. Browser QA pending.

### P10 UI and preview candidate (alpha.16)
Responsive container-aware inspector on desktop and bottom overlay on small screens; compact thumbnail presets and separate tabs for customization/personal presets. Debounced nonce/request-scoped snapshot preview, obsolete reply rejection, changed/skipped counts, page and selection invalidation, native PNG compare with synchronized scroll/zoom and no visible editor chrome. Raster preview is on-demand in comparison view; hidden isolated editors are disposed after rendering. Full-document preview reports document-wide counts while rendering current page. Grid layout moved to Tools. Browser fixture now compares actual PNG bytes before Apply and asserts saved native fillColor. Preview/apply remain candidates pending CI and real DSH acceptance. Semantic classification is heuristic, not a guaranteed inference of business semantics. No edits to oh-my-data.

### P10 automatic raster and visual regression (alpha.17)
Engine checkpoint eb05c676 passed full CI including Chromium and WebKit fixtures (48946741795). Add an actual auto-rendered current-page thumbnail in the inspector, not just automatic XML stats, with 400 ms debounce and stale result invalidation. Comparison renders only visible panes and synchronizes their scroll/zoom. Browser regression now compares decoded pixels instead of encoded PNG metadata. Alpha.17 CI and real DSH acceptance pending. Semantic mapping remains hue-based; exact original editor viewport pan/zoom is not replicated in the raster comparison, which fits the diagram independently. Repeated non-12px font scaling can accumulate if applied repeatedly; use 12px to keep original size hierarchy. No workspace file changed.

### P10 font hierarchy stabilization (alpha.18)
Non-default font sizing normalizes against the most frequent eligible node size (ties choose the smaller size), keeping title/body proportions and avoiding cumulative scaling on repeated application. Default 12 preserves existing sizes. Add idempotence regression. Alpha.16 full CI passed (48947009920); alpha.17 unit/build passed and browser suite was still running at this checkpoint. Alpha.18 QA pending. Exact live editor viewport sync and semantics beyond heuristic hue groups remain limitations.

### P10.1 (alpha.19)
User screenshots show Blueprint selection but pastel output and legacy “Thay đổi 8 ô” fallback, consistent with frontend/Host runtime mismatch (not confirmed on local machine). Exact article XML reviewed read-only; contains plain default labels, object-wrapped cells and pastel frames. Add styleProtocol=2 on isolated bridge handshake and commands; client refuses stale runtime, requires counts, and shows a full-restart hint rather than silently accepting old preview. Native preview opens on preset selection, labels actual selected preset, compact no-wrap toolbar and segmented compare, expandable canvas and explicit errors. Remove duplicate mini raster. Browser fixture tests wrapped node, uniform blue output, pixel comparison and expanded preview. Alpha.18 full CI passed; alpha.19 pending. No user workspace files changed.

### P10.2 — Soft Pastel Explainer default (alpha.20)
Add Explainer preset with semantic palette, retain legacy preset ID, default fresh preferences/new-document insertion (including exact generated workspace blanks), respect user overrides, reset insertion default when importing a different document. AI creation guidance only for Explainer; existing file/geometry never automatically restyled. White, grid-off free canvas for new blanks. Reconstruct client bundle from source, update unit/browser fixture expectations. Local full npm test and real DSH/mobile not run in connector-only environment; CI pending. No workspace file rewritten.
