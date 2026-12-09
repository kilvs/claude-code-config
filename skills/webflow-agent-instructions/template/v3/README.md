# Client-First v3 layer

The base kit in `template/` is written for **Client-First v2.1** sites. This folder holds the
files that change on a site cloned from the **Client-First v3** starter (the user, 9 Dec 2026: "our
current instruction kit is for v2.1 its better this way so we dont get lost when working on sites
with different client first version").

Every existing site is v2.1
and keeps the base kit. Never migrate a v2.1 site to v3.

## How to tell which version a site is

Read `get_variable_collections` and `get_all_components` before deploying.

| Sign | v2.1 | v3 |
|---|---|---|
| Variable collections | a starter `default` collection (`- Base Color -`, `Background Color/…`) | **Base, Theme, Typography, Layout, Sizes** |
| Components | none shipped | **`Global / Styles`**, `Template / Section`, `Template / Core Structure` |
| Global CSS | one embed | two embeds, classes `global-styles_default` and `global-styles_custom` |
| Spacing classes | `margin-top` + `margin-medium` combo | one class: `margin-top-medium`, `gap-medium` |

## Deploy order

1. Base files from `template/`.
2. Then the v3 files below, replacing the base file at the same path.
3. Then the org files from `template/orgs/<org>/` (naming and builder), **except
   `rules/core-structure.md`**: the v3 core-structure rule wins, because it is written in both
   naming dialects. Org naming still applies.

| v3 file | Replaces | Why |
|---|---|---|
| `rules/core-structure.md` | `rules/core-structure.md` (base and org) | Flat nest: the section class carries the padding |
| `rules/sizing-and-tokens.md` | `rules/sizing-and-tokens.md` | Five shipped collections, one-class spacing, v3 scale |
| `rules/components.md` | `rules/components.md` | Global CSS goes in the `global-styles_custom` embed |
| `webflow-skills/variables.md` | `webflow-skills/variables.md` | The v3 token system and setup order |
| `webflow-skills/client-first-v3.md` | nothing (added) | Where the v3 site differs from the `client-first-builder` skill; this skill wins |

## Decisions

- Component names: **keep ours** (`Section: CTA`, `Card: Insight`). Finsweet's shipped components
  keep their own names.
- Everything else: follow v3 (five collections plus our Animation and Components, one-class spacing
  on the v3 scale, theme classes, the new utilities, custom class first then utility combos,
  Finsweet's two-embed Global Styles, the starter's own class names).

## Verified on the v3 clone (Built For Law, 9 Dec 2026)

- Breakpoint modes: Typography and Layout each have **Desktop (base), Tablet, Mobile Landscape**.
  They are **manual modes applied on the `body` tag** at `medium` and `small`, the same method our
  v2.1 kit uses. So the "one breakpoint binds one collection" limit still stands; v3 avoids it
  with manual modes on both. There is **no Mobile Portrait mode**: 479 and below inherit Mobile
  Landscape. Base, Sizes have one mode. Theme has Base mode and **Dark Mode, with no values filled**.
- Spacing scale (Layout `Spacing/`): 0 · xxtiny 0.25 · xtiny 0.5 · tiny 0.75 · xxsmall 1 ·
  xsmall 1.25 · small 1.5 · medium 2 · large 3 · xlarge 4 · xxlarge 5 · huge 6 · xhuge 8 ·
  xxhuge 12 rem. From `medium` up the steps shrink per mode (medium 2 / 1.5 / 1.25, large 3 / 2.5
  / 1.5, xxhuge 12 / 8 / 6). `Spacing/global-padding` 2.5 / 2.5 / 1.25.
  `Section Padding/` small 3 / 3 / 3, medium 5 / 4 / 3, large 8 / 6 / 5.
- **Same names, different values below `small`** compared with our v2.1 scale (v2.1 `tiny` 0.5 is
  v3 `xtiny`; v2.1 `xsmall` 1 is v3 `xxsmall`). Never carry a v2.1 size name onto a v3 site by
  habit.
- Shipped sample sections `section_cf-hero` and `section_rename` bind padding-top/bottom to
  `Section Padding/medium` and padding-left/right to `Spacing/global-padding`: the flat nest.
- Shipped classes: one-class `margin-*` / `padding-*` in every direction, `gap-0…xxhuge`,
  `padding-section-top-/bottom-[size]`, `text-style-balance/pretty/1line`, `grid-autofit*`,
  `grid-autofill*`, `grid-span-full`, `text-weight-inherit`, `text-weight-normal`,
  `text-color-alternate`, `background-color-alternate`. `spacer-*` classes still ship.
- **Not shipped:** `theme-dark` / `theme-light` classes (Finsweet's docs suggest them; we create
  them). Container classes use `margin: auto !important`.
- Variable names: Title Case groups, lowercase names (`Spacing/medium`, `Text/primary`,
  `Button Primary/background-hover`, `H1/h1-font-size`, `Font Size/large`). Compiled CSS names
  look like `--_layout---spacing--medium`; Base colours compile without the collection prefix
  (`--brand--blue`).

## Keeping it in sync

When a base file changes, check whether its v3 copy needs the same change. The v3 files are full
copies only where they replace a base file; the added `client-first-v3` skill lists differences
only. Finsweet's docs: https://finsweet.com/client-first/docs/whats-new. Their official AI file
(`client-first.md`, beta) is **not** deployed beside this kit, because two instruction sets would
contradict each other; fold anything useful from it into these files instead.
