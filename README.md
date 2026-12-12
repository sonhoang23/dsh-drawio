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
