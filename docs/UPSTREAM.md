# UPSTREAM / provenance

- Draw.io: https://github.com/jgraph/drawio
- Official embed protocol: https://www.drawio.com/docs/reference/embed-mode/
- DSH: https://github.com/deepseek-ai/deepseek-harness
- DSH client plugin reference: https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/client/modules
- DSH bundle guide: https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.md
- DSH webserver reference: https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/web-server.md
- DSH workspace files reference: https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/api/workspace-files

No source code or assets from Draw.io or previous diagram plugins are copied here. P01 references the official remote editor only after opt-in. Review the exact upstream source/asset licenses, trademarks, dependency integrity and Safari compatibility before P02 vendoring. Do not assume Safari iOS 17 support from a current upstream browser-support statement.

## P02 candidate
GitHub release https://github.com/jgraph/drawio/releases/tag/v32.8.3 lists draw.war. Candidate is not yet vendored or approved. Record exact SHA-256 and license inventory before installation.

## Archive review workflow
Upstream tag LICENSE is Apache-2.0; this does not establish the licensing of every bundled third-party asset. GitHub release metadata matches editor-lock.json. Run `npm run editor:fetch` followed by `npm run editor:prepare` to stage the exact archive in `.editor-cache/review-<sha256>/`. Inspect `inventory.json` and third-party notices before enabling any serving or redistribution. Never expose WEB-INF/META-INF or arbitrary archive paths as web resources.
