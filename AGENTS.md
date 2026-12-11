# DSH Drawio development rules

- Scope all changes to `sonhoang23/dsh-drawio`; do **not** copy code from older personal diagram repos.
- Read `docs/MASTER_PLAN.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DESIGN_CONTRACT.md`, `docs/UPSTREAM.md` before implementing work.
- Implement in dependency order; do not claim mobile, Cloudflare or workspace persistence verified without real tests.
- Avoid new ports/engines/tunnel hostnames. Prefer a self-contained editor; an online embed is POC-only and consent-gated.
- Reject unknown iframe origins/sources and malformed events. No credentials or workspace API tokens may cross the bridge.
- Do not silently overwrite workspace files, allow `..` escapes, or hide file-save failures.
- Do not blindly vendor upstream binaries/assets; pin releases, examine licensing, browser support and provenance.
- Keep core logic testable with Node built-ins. Run tests and regenerate `lib/client.js` before commits.
- Record status and specific verification evidence in `docs/PROGRESS.md`; use descriptive commit messages.
