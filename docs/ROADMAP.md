# ROADMAP — approved 2026-12-12

P00 foundation complete. P01 studio entry accepted by user on desktop v0.1.3; full editor acceptance pending. P02 → P03 → P04 → P05 → P06 → P07 → P08. Security gates apply throughout, not deferred to P08.

## P02

| ID | Task | Status |
|---|---|---|
| ENG-01 | Remove trial screen after local editor passes isolation gate | Implemented candidate; DSH QA pending |
| ENG-02 | Auto-open editor | Implemented candidate; DSH QA pending |
| ENG-03 | Package pinned upstream assets | Implemented candidate; DSH QA pending |
| ENG-04 | Remove external embed dependency | Implemented candidate; DSH QA pending |
| ENG-05 | No extra engine/port/hostname | Implemented candidate; DSH QA pending |
| ENG-06 | Offline external-network independence | Implemented candidate; DSH QA pending |
| ENG-07 | Upstream version management | Implemented candidate; DSH QA pending |

## P03

| ID | Task | Status |
|---|---|---|
| WS-01 | Open .drawio directly | Viewer candidate; DSH QA pending |
| WS-02 | Read workspace file | Host fsRead candidate; DSH QA pending |
| WS-03 | Save original | Guarded implementation; runtime QA pending |
| WS-04 | Save As | Guarded implementation; runtime QA pending |
| WS-05 | Create from folder menu | Guarded implementation; runtime QA pending |
| WS-06 | Multiple tabs | Session/path-keyed viewer candidate; DSH QA pending |
| WS-07 | Dirty indicator | Temporary copy dirty indicator; DSH QA pending |
| WS-08 | Unsaved close guard | Backlog |
| WS-09 | Conflict detection | Guarded implementation; runtime QA pending |
| WS-10 | Optional autosave | Guarded implementation; runtime QA pending |
| WS-11 | Draft recovery | Memory and opt-in session draft candidate |
| WS-12 | Recent diagrams | Session recent menu candidate |
| WS-13 | Support .drawio.xml | Compound detector candidate; host dispatch pending |
| WS-14 | Thumbnails | Current-page on-demand preview candidate; workspace list thumbnails pending |

## P04

| ID | Task | Status |
|---|---|---|
| UI-01 | Theme sync | DSH ThemePresenter DOM contract candidate; clean editor follows host, dirty editor defers reload |
| UI-02 | Vietnamese/English | Editor locale preference candidate |
| UI-03 | Minimal toolbar | Compact controls candidate |
| UI-04 | Fullscreen | Full-window mode candidate |
| UI-05 | Collapsible inspectors | Format inspector preference candidate |
| UI-06 | Remember viewport/page | Session-scoped pan/scale/page observer and restore candidate, pinned upstream hook; real runtime QA pending |
| UI-07 | Keyboard shortcuts | Parent keyboard shortcut candidate |
| UI-08 | Filename/save status | Save status candidate |
| UI-09 | Persist preferences | Local preferences candidate |
| UI-10 | Split-panel sizing | Adjustable document tools panel height; native Shapes splitter retained |

## P05

| ID | Task | Status |
|---|---|---|
| MOB-01 | Maximize canvas | Full-window candidate |
| MOB-02 | Touch toolbar | 44px controls and scrollable mobile toolbar candidate |
| MOB-03 | Shapes bottom sheet if upstream supports | Native shape picker quick action candidate instead of separate sheet |
| MOB-04 | Collapsible format inspector | Inspector preference candidate |
| MOB-05 | Pinch/pan | Backlog |
| MOB-06 | Tap to add node | Native shape picker exposed through touch toolbar; device QA pending |
| MOB-07 | Touch connections | Backlog |
| MOB-08 | Long press | Backlog |
| MOB-09 | Accessible save | Save controls candidate |
| MOB-10 | Landscape | Viewport-relative overlay candidate |
| MOB-11 | Read-only mode | Upstream readOnly candidate |
| MOB-12 | iOS Safari/Android Chrome tests | Backlog |

## P06

| ID | Task | Status |
|---|---|---|
| DOC-01 | Multiple pages | Explicit upstream pages mode candidate; multi-page acceptance pending |
| DOC-02 | Upstream templates | Offline built-in chooser callback candidate; QA pending |
| DOC-03 | Workspace templates | Workspace template load candidate |
| DOC-04 | Duplicate | Exclusive sibling duplicate candidate |
| DOC-05 | Clipboard import | Paste XML candidate |
| DOC-06 | PNG export | Export candidate; browser QA pending |
| DOC-07 | SVG export | Export candidate; browser QA pending |
| DOC-08 | PDF export if supported | Local current-page and all-page A4 raster PDF candidate; vector PDF not implemented |
| DOC-09 | XML export | Export candidate; browser QA pending |
| DOC-10 | Copy image | Export candidate; browser QA pending |
| DOC-11 | Export to workspace | Guarded exclusive PNG, strict passive SVG and Host-generated raster PDF candidates |
| DOC-12 | Custom shapes | Native createShape/editShape XML actions exposed; library persistence not claimed |

## P07

| ID | Task | Status |
|---|---|---|
| AI-01 | Prompt to diagram | DSH model candidate; runtime QA pending |
| AI-02 | Prompt editing | DSH model candidate; runtime QA pending |
| AI-03 | Diagram analysis | DSH model candidate; runtime QA pending |
| AI-04 | Markdown conversion | DSH model candidate; runtime QA pending |
| AI-05 | Mermaid conversion | DSH model candidate; runtime QA pending |
| AI-06 | Mindmap conversion | DSH model candidate; runtime QA pending |
| AI-07 | Architecture from source | DSH model candidate; runtime QA pending |
| AI-08 | DSH context | Owner-only live session text retrieval with editable preview and explicit consent candidate |
| AI-09 | Preview proposed changes | DSH model candidate; runtime QA pending |
| AI-10 | Before/after diff | Isolated read-only side-by-side previews candidate; runtime QA pending |

## P08

| ID | Task | Status |
|---|---|---|
| SEC-01 | Asset provenance | Archive provenance verified; distribution review pending |
| SEC-02 | Editor isolation | Chromium isolation fixture passed; DSH QA pending |
| SEC-03 | Message validation | Guarded implementation; real host QA pending |
| SEC-04 | XML validation | Guarded implementation; real host QA pending |
| SEC-05 | Size limits | Guarded implementation; real host QA pending |
| SEC-06 | Workspace authorization | Guarded implementation; real host QA pending |
| SEC-07 | Conflict-safe writes | Guarded implementation; real host QA pending |
| SEC-08 | Crash recovery | Guarded implementation; real host QA pending |
| SEC-09 | Cloudflare QA | Backlog |
| SEC-10 | DSH compatibility | Backlog |
| SEC-11 | Lazy loading | Lazy editor/session acquisition candidate |
| SEC-12 | Resource cleanup | Port, ticket and timer cleanup candidate |

## P09 — Style Studio (approved extension)

| ID | Task | Status |
|---|---|---|
| ST-01 | Eight presets, semantic colors | Implemented candidate |
| ST-02 | Responsive panel, instant sample preview, controls | Implemented candidate |
| ST-03 | Native transaction apply to selection/current page; undo | Implemented candidate; real editor QA pending |
| ST-04 | Persist last chosen preset/settings | Implemented candidate |
| ST-05 | Actual diagram before/after preview, full-document apply | Candidate; snapshot restore, native history resets |
| ST-06 | Custom presets, favorites, JSON import/export, extract style | Candidate |
| ST-07 | New-document default, new-node style lock, AI style context | Candidate; native insertion defaults |
| ST-08 | Auto layout separate from style | Candidate; selected sibling grid |
| ST-09 | Desktop/mobile/Cloudflare and save/undo regression | Browser regression extended, CI and actual runtime pending |

Dependency: ST-01–04 → initial ST-09 acceptance → ST-05–07 → ST-08. No new trust boundary or runtime dependencies. Style does not mutate geometry or directly save files.

## P10 — Style Studio UX & Reliability (approved)

| ID | Work | Status |
|---|---|---|
| STX-01 | Recognize default label shapes and skip protected cells | Candidate |
| STX-02 | Shared apply and preview transform | Candidate |
| STX-03 | Semantic palette, uniform, keep colors, colors only; font hierarchy | Candidate |
| STX-04 | Right inspector and mobile sheet | Candidate |
| STX-05 | Preset thumbnails | Candidate |
| STX-06 | Debounced automatic raster preview | Candidate; inspector thumbnail and compare view |
| STX-07 | Canvas-only before/after | Candidate; native PNG snapshots |
| STX-08 | Synchronized zoom/pan/page and fullscreen comparison | Candidate zoom/pan/current page; fullscreen uses Studio |
| STX-09 | Mobile sheet | Candidate |
| STX-10 | Changed/skipped counts | Candidate UI and engine |
| STX-11 | Cancel obsolete previews | Candidate generation ID and debounce |
| STX-12 | Multi-page regression with default shape and semantic palette | Unit and browser fixture candidate; CI pending |

## P10.1 — Compact toolbar and preview compatibility
- STX-13: style protocol version guard and actionable stale-runtime warning; block mismatched apply.
- STX-14: one-line compact main/compare toolbars, segmented comparison and expandable preview.
- STX-15: auto-preview in canvas on preset selection, remove redundant inspector image, label selected preset and require counts.
- STX-16: browser regression with wrapped article nodes, explicit palette and wide comparison. Candidate; latest CI and real DSH QA pending.

## P10.2 — Soft Pastel Explainer (approved)
- STX-17: add Explainer semantic preset and make fresh/new-document default; preserve explicit user choices and existing documents; candidate implemented, unit/browser CI and DSH QA pending.
