# MASTER PLAN — DSH Drawio

## Vision

A trustworthy DSH-native drawing workspace: open/create/edit/save/reopen `.drawio` diagrams on desktop and mobile, directly through the normal DSH connection, without a separately deployed editor engine or extra Cloudflare host.

## Scope and exclusions

The new repository is independent from all previous personal DSH diagram plugins. Prefer upstream drawing functionality over recreating Draw.io. No automatic external uploads; no workspace mutation without explicit user actions and a version-guarded Host capability.

## Two-stage approach

1. **Integration POC**: prove DSH bundle installation, sidebar registration, the official Draw.io JSON embed protocol, origin validation, file import and `.drawio` download. A remote embed is *temporary*, gated by explicit consent, and not suitable for confidential documents.
2. **Production architecture**: package/pin the upstream editor assets on the existing DSH origin, without a separate server/port/tunnel, then implement workspace-scoped authenticated read and revision-checked save using supported Host APIs. DSH's built-in `/plugins/.../assets` allowlist cannot currently serve arbitrary HTML/JS application trees, so serving the upstream app requires validated integration with the existing Host webserver or an upstream-supported asset-packaging extension; do not misrepresent this as solved frontend-only.

## Release gates

- **P00**: source-reviewed manifests, security contract, documentation and test skeleton.
- **P01**: installable, consent-gated online embed POC and a passing local test suite; browser/DSH runtime acceptance remains manual.
- **P02**: offline-capable self-hosted editor under the existing DSH origin, no engine process, secure assets and pinned upstream.
- **P03**: workspace open/save, conflict control and recovery.
- **P04**: desktop/mobile, Cloudflare, security regression and packaging.
- **P05**: optional templates/export/AI after core functionality is stable.

## Approved expanded roadmap (2026-12-12)
P02 local runtime; P03 workspace; P04 desktop; P05 mobile; P06 documents/export; P07 AI; P08 QA/release. The detailed task inventory in ROADMAP.md supersedes the original P04/P05 grouping. Keep the repository independent. Prioritize native workspace editing and safe local runtime before optional features.
