# Unpublished projects

Projects taken offline for now, at the owner's request, and kept so they can come back.

| Slug | Since | Why | Was in |
| --- | --- | --- | --- |
| armani-residences-marbella | 3 December 2026 | Owner: off until it can be republished with the right information | `area-marbella` featuredProjects, first position |

While a folder is here: no project page in any language, no card, no catalogue or connector
entry, and its images in `assets/liora/projects/<slug>/` are not copied to `dist/`.
`build_dist.mjs` answers its old addresses with a 302 to the developments page in the same
language, so search engines keep the URL.

To republish: correct the record, `git mv` the folder back to `content/liora-projects/`, put the
slug back into its area's `featuredProjects` in `content/nueva-areas.json`, run the whole build
chain, then regenerate the media worker allowlist (`node infra/media-worker/make-allowlist.mjs`).
