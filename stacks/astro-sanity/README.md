# Astro + Sanity playbook

**Status:** learning. Since 13th Dec 2026.

## What it is used for
Code-built marketing sites where editors want a Webflow-like editor. Every site starts from
the starter repo, **Symbiote**; which orgs and clients use it lives in their cards.

## Conventions
- Start every site from the starter. Its `AGENTS.md` holds the code rules; its README the steps.
- Page builder: a section is a schema (`sanity/schemaTypes/sections/`) plus an Astro component
  (`src/components/sections/`), registered in `PageBuilder.astro`.
- Studio embedded at `/admin`, server output on Vercel, draft mode by signed cookie.
- Plain CSS tokens in `global.css`, Client-First style class names, tokens before new CSS. No
  Tailwind for client builds; other projects undecided (13th Dec 2026).
- PageSpeed targets 90 to 100, then 100 for accessibility, best practices and SEO: starter
  `docs/performance.md` (images, fonts via `npm run fonts`, iframes) and `docs/motion.md`
  (strict: never hide the first screen; animation tool picked per project).
- Types from Sanity TypeGen (`npm run typegen`), never hand-written.

## Pushing (13th Dec 2026)
Symbiote template repo (public): the user's own changes skip pull requests (since 13th Dec 2026).
Commit, then push `staging` and `main` directly, on the user's word. GitHub lets admins past the
`main` rule; other people and Dependabot still come in by pull request. Every repo made from it
is private: push to `main` and `staging` without asking, no pull requests. Pushing `main` deploys
to Vercel; that is covered too.

## Launch (13th Dec 2026)
A client build can block crawlers until launch: `robots.txt` returns `Disallow: /` unless `PUBLIC_INDEXABLE=true` is set on the Vercel production environment (previews always block). At launch, set it and redeploy. Since 13th Dec 2026 this is the template default (pull request #12, merged): every new build starts blocked. The Symbiote template's own site has `PUBLIC_INDEXABLE=true` set and stays indexable.

## Building from a design

Sanity sites are custom per brand. Before coding from Figma, Paper or any design file, scan every
page and breakpoint for what repeats: sections and the elements inside them (buttons, cards,
stats, list items). Sort each into section, object, site setting or collection; repeating items
become array fields so editors can add, remove and reorder; same structure with a different look
is an option field, a different structure is a new section. Write the inventory down and confirm
it before building. Full steps: "Building from a design" in the starter's `AGENTS.md`.

## Accounts and tools
GitHub, Sanity and Vercel accounts come from the org card. Sanity MCP: `https://mcp.sanity.io`.
Profile table: `general/how-i-work.md`.

## Gotchas that became rules
| Date | What happened | Rule |
|---|---|---|
| 13th Dec 2026 | `@sanity/icons` 5 removed root imports | Import each icon from its path: `@sanity/icons/Cog` |
| 13th Dec 2026 | `./sanity/schema` resolved to `schema.json` beside the folder | Schema folder is `sanity/schemaTypes` |
| 13th Dec 2026 | Visual Editing needs server rendering | `output: 'server'`; static output can't preview drafts |
| 13th Dec 2026 | Stega markers break URLs and class names | `stegaClean()` any string used as an href, class or comparison |

## Pointers
Official code read: `sanity-io/sanity-astro`
(apps/movies, apps/observatory), `sanity-template-nextjs-clean`, agent skills in
`sanity-io/agent-toolkit` (not adopted yet). Docs: https://www.sanity.io/docs/llms.txt.
