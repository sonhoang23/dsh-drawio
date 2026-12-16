# DESIGN CONTRACT (draft for production)

## Trust boundary

DSH Host owns filesystem authorization, workspace policy and write concurrency. Browser panel receives only the selected document and a scoped file handle through a sanctioned DSH capability. Draw.io editor is a separate, isolated frame. Only a minimal typed `postMessage` bridge crosses the boundary, with exact `origin` and `source` checks. Never use `targetOrigin: '*'`, never place credentials in the frame, never eval XML, never allow untrusted content to navigate the top DSH page.

The current P01 uses an opt-in remote iframe, `https://embed.diagrams.net`; even though file data is exchanged client-side by `postMessage`, an external service and browser context are involved. It is **not** guaranteed private/offline. The production target uses a pinned, same-deployment Draw.io asset set served under an isolated origin/policy verified for script separation. A same-origin iframe with `allow-scripts allow-same-origin` is not an isolation boundary; do not enable that combination in a same-origin sandbox without architectural review.

## File and workspace contract

Accept only `.drawio`/`.xml` XML diagram data within configured byte limits and verify parsing without external entities. Preserve multi-page and compressed XML structures. Browser-only downloads are not considered workspace saves. For the production write path, Host must enforce workspace-relative paths, check symlinks and permissions, validate expected file version atomically with the write, and return the new version. Show conflicts and preserve unsaved content. File operations need authorization for the connecting Peer, not just a guessed session ID.

## DSH integration findings

- DSH `package.json` declares a `dsh.bundle.patch` profile layer and `dsh.client` browser half; build must ship `lib/client.js`.
- Browser UI contributes `sidebar.panellist` and keyed `main` via `ctx.slots.inject`; panels are loaded by the DSH plugin client module registry.
- Standard DSH plugin `/plugins/.../assets` serves images and fonts only. It does *not* provide a general HTML/JS static webapp directory.
- DSH has `ctx.webServer.register` for authenticated/anonymous resource routes on the existing listener, but this needs explicit threat modelling, no API proxy, and static-file release integrity.
- The built-in `workspaceFiles` Remote is **read-only**; do not infer it provides write methods.

## P01 behavior

User explicitly enables online editor; browser displays an external editor frame. P01 supports import/new/save to local download. The Apply/Save response and autosave update the in-memory XML draft. Close/reload with dirty draft requires confirmation. No automatic remote upload API, no workspace modification, no iframe outside `embed.diagrams.net`.

## Expanded acceptance
Better Sidebar workbench uses registerTab and supported file viewer/action contracts. Direct file opening and saving must preserve per-tab identity, revision and dirty state. Mobile controls must use supported upstream capabilities; no invented editor APIs. Do not remove external consent until isolated local runtime is verified. AI changes require preview and explicit apply.

## P02 static resource candidate
The documented DSH WebResourceRoute interface can deliver GET/HEAD static resources on the existing listener. `lib/editor-resource.js` implements the candidate resource with version/digest path, explicit asset type/root allowlist, credential-free `Origin: null` CORS, sandbox without `allow-same-origin`, and CSP limiting resource loads to that path. It deliberately has no Host registration or default HTML entrypoint. The real browser must prove that opaque-origin asset fetches are admitted by DSH and that a dedicated MessageChannel bootstrap can deliver typed editor commands without a parent wildcard. Never use this candidate as proof of offline isolation or enable confidential documents before those tests. URL scheme/host handling behind Cloudflare and self-navigation risk require explicit QA.

The candidate `lib/editor-bridge.js` transfers one MessagePort from the opaque frame to the known parent origin, validates exact source, opaque origin and per-frame nonce, and feeds typed load/export/status commands to the upstream embed handler. Upstream still emits its normal window events to its immediate parent; production must additionally bind lifecycle/handshake state and reject stale/navigated frames before accepting XML. The CI-only browser fixture is not a substitute for real DSH/Cloudflare acceptance.

## DSH source-admission adaptation
Official DSH source rejects opaque Origin/null and cross-site requests even for anonymous static routes. Do not weaken the global source policy. The authenticated `runtime-session` route uses ordinary Host admission and returns only an authority-bound, bounded-lifetime random capability for exact pinned Draw.io static assets. The documented `webserver/request` middleware owns only `/dsh-drawio/runtime/` paths; validates method, capability, expiry and Host; delegates all other paths unchanged; never forwards cookies, auth headers, document contents, workspace handles or API calls. This intentional narrow static-only admission boundary is distinct from DSH authentication. It does not grant access to any DSH data. CSP uses the issuer-bound browser origin (not the Host's placeholder URL), including HTTPS behind a proxy. Real DSH/Cloudflare and lifecycle QA remain required before production acceptance.

The v0.2.0-alpha.1 client uses only the authenticated local session path; the remote consent flow is removed. Initial upstream `init` and the one nonce-bound MessagePort handshake must both arrive before a document is sent. Subsequent iframe navigation invalidates the port; exports must match an outstanding request and active document epoch. The production candidate still has no workspace mutation capability. Browser DOMParser and exact UTF-8 size checks protect import and returned XML; compressed content remains unexpanded by the plugin. Actual DSH and mobile compatibility remain unverified.

## P03 guarded filesystem backend
Use DSH fs service, not Better Sidebar mtime write route. Require admitted owner Peer and live session, derive root/policy server-side, reject traversal/symlink components and canonical escapes. `writeBytes` always receives createIfAbsent or replaceIfVersion, plus workspace-write sandbox policy; no unconditional write. Read obtains stable version around bounded UTF-8 read. Missing or read-only capability fails closed. Native provider owns atomicity and external concurrency semantics. No credentials cross the editor bridge. Host XML root/DTD and byte validation is a preliminary admission check; browser additionally parses XML.

### Alpha.11 authenticated shared endpoint
GET/HEAD and POST on the established runtime-session URL are dispatched by one authenticated Host handler; only GET/HEAD issue static editor tickets and POST delegates to the existing owner-only versioned workspace handler. The legacy workspace POST remains registered. The static-ticket middleware is unchanged and cannot carry workspace requests. HTTP response marker distinguishes the plugin handler from an empty Host fallback. Browser-only copy remains fail-closed when guarded read is unavailable.

### Alpha.12 runtime compatibility
Keep opaque iframe and exact-origin, nonce-bound communication. Startup diagnostics are limited to a fixed error code and allowlisted script basename, never raw stack, ticket, file content or credentials. One cache-busting retry is allowed for the three pinned local upstream deferred scripts only. PWA disabled; HTML entry script tags opt out of Rocket Loader and asset responses declare no-transform. No proxy security bypass or external fallback.

## Soft Pastel Explainer default
Canonical design guidance: https://github.com/sonhoang23/oh-my-data/blob/main/.agents/skills/references/soft-pastel-explainer.md (v1.0.0). Plugin carries a local token snapshot, no runtime network dependency. Palette application is an explicit style-only transaction; never infer a semantic redesign or change topology. New blank insertion defaults and AI creation guidance are separate; preserve saved overrides, legacy preset and all existing file bytes on open. No change to trust boundaries or versioned save.
