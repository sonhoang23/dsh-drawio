# DSH Drawio

Independent Draw.io integration for DeepSeek Harness. This repository is **not** based on previous DSH diagram plugins.

Status: research and independently implemented browser proof of concept; not yet a production workspace editor. See docs/PROGRESS.md for verified capabilities and blockers.

## Installation (proof of concept)

Clone this repository, then from its parent directory run:

```sh
dsh plugin --profile web add ./dsh-drawio
dsh --profile web --dump-config
dsh --profile web
```

The plugin adds a **Drawio** panel to the DSH sidebar. Editing uses `embed.diagrams.net` **only after explicit consent**; loaded diagrams are handled via the browser iframe protocol and saved as downloaded `.drawio` files. It does not yet write directly to a DSH workspace and is not offline. Do not use for confidential diagrams while the remote-editor proof of concept is enabled.

No extra engine, local port or Cloudflare hostname is required for this proof of concept. For a self-contained production editor the upstream assets must be reviewed and packaged separately; see docs/DESIGN_CONTRACT.md.

## Development

```sh
npm test
npm run build
```

Node.js 22+ recommended. No runtime npm dependencies are needed for the POC; DSH supplies React to the browser bundle.

## Sources and attribution

Editor upstream: https://github.com/jgraph/drawio, https://www.drawio.com/docs/reference/embed-mode/ . Upstream source and assets are not included in this repository. Draw.io and diagrams.net marks are owned by their respective owners. Plugin code: MIT license.

## Local editor preparation (review only)

```sh
npm run editor:fetch
npm run editor:prepare
```

The pinned WAR is verified, unpacked into an ignored review directory and inventoried by SHA-256. This does not enable the editor or change the existing consent gate. Review third-party licenses and isolation before serving assets.
