# ROADMAP

| Phase | Work | Acceptance | Status |
|---|---|---|---|
| P00 | Validate DSH bundle/client contract and Draw.io JSON embed protocol, write planning docs | Source references, independent repo | Implemented |
| P01 | React sidebar POC, explicit opt-in remote editor, XML import/download, origin checks, tests | Test suite + real DSH smoke test | Implemented; runtime unverified |
| P02 | Pin and package upstream static webapp through existing DSH web origin | Offline page loads without extra host/port; license and CSP checks | Backlog |
| P03 | Workspace scoped read/create/save and version conflict protection | Open/edit/save/reload on workspace file, no silent overwrite | Backlog |
| P04 | Mobile and desktop UX + security/Cloudflare tests and install docs | iOS/Android/desktop acceptance | Backlog |
| P05 | Export templates, AI-assisted diagrams | Only after stable P04 | Later |

**Blocking dependency:** P02 must validate the way DSH serves HTML/JS editor resources. The current client plugin assets route serves only images/fonts, not arbitrary upstream app trees. Do not bypass DSH authentication or sandbox isolation to work around this.
