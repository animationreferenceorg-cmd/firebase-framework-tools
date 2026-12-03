# AnimRef Studio: from one entry point to a connected project

## What this slice ships

`/studio` guides artists from reference discovery through boards, creation, portfolio and promotion. It only links to tools that already exist. It does not create a cloud project, publish private work, or change current entitlements. It stays out of indexing and shared navigation until a preview review.

## One small end-to-end pilot

Use the existing soccer study as the public starting point. The artist saves a reference, records and attaches their own short performance, sends it into a Maya scene, and sends back a playblast as a new private version of the same shot. They trim the playblast and explicitly select a shareable version for a portfolio breakdown. A public viewer can discover the breakdown and start a blank study with suggested references; they cannot copy the original project's private work.

## Contracts for the next slices

| Record | Minimum fields and behavior |
| --- | --- |
| Project / shot | Stable project ID plus owner and shot ID; title, rational FPS and first frame. The web workspace and DCC plugin refer to the same IDs, not a filename or a public slug. |
| Reference | Source ID, title, optional source in/out and timebase, note/tags, and provenance. Link to existing catalog objects; do not copy their footage into user workspaces or exports. |
| Owned media | Opaque asset ID, upload/readiness state, media kind and ownership. Leave the original untouched. Do not treat a browser object URL, filesystem path, or provider URL as a portable asset identifier. |
| Playblast version | Shot ID plus immutable version ID, user media asset, upload idempotency key and source frame range. Repeated network delivery must not create an extra version. |
| Edit | Shot ID, selected authorized source/version and nondestructive trim range. The first editor can be local-only; connect it later through an explicitly selected, authorized shot asset. Do not promise frame-accurate codec round trips until proven. |
| Publication | Public ID plus a deliberate snapshot of explicitly selected export/portfolio fields, contribution credits, and publication state. Never point a public page at the private source or rely on hiding links for authorization. |

This is a contract to validate, not a schema migration. Reuse existing Boards and portfolio IDs as links until their ownership and lifecycle are verified. Do not repurpose publicly shared boards as private projects. Define access separation and deletion before persisting a pilot: reject cross-account reads and writes, prevent cross-project media references, and keep signed media capabilities short-lived and purpose-limited.

## Suggested integration order

1. Review Studio entry, portfolio improvements, and the standalone local shot editor independently. Link `/shot-editor` from Studio only after the route has shipped and an independent release can never point to a missing page.
2. Prototype one private project and one Maya shot using stable IDs. Reuse the existing playblast draft upload with an explicit project/shot handoff, managed by an authenticated owner.
3. Connect only self-owned playblast media to the editor, then connect one export to an explicit, reviewed publish action in the portfolio. Keep export-to-partner neutral; avoid making shared review a dependency.
4. Add discovery back-links and a simple promo kit (thumbnail, share URL, vertical teaser). Verify every asset is authorized before enabling sharing.

Before enabling the workflow for customers, run two-account access checks, mobile capture and resume, version retry/idempotency, trim/export in target browsers, and deliberate publish/unpublish. Add counts for project start, second playblast, first export, first publish, and paid conversion; exclude personal filenames and media content. Measure repeat creation before using new features as a paywall.
