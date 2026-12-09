---
name: client-first-v3
description: How this site differs from the client-first-builder skill, because it was cloned from the Client-First v3 starter. Read it together with client-first-builder before building or editing any section, spacing, theme, global CSS or page structure. Where the two skills disagree, this one wins.
---

# Client-First v3: what changes on this site

This site was cloned from the Client-First v3 starter (Finsweet, verified on a clone 9 Dec 2026). The `client-first-builder` skill still applies for naming, components, buttons, state classes, SVGs, code embeds and the worked examples. The sections below replace its matching parts.

## 1. Core structure (replaces builder section 3)

```
page-wrapper
├─ navbar (outside main)
├─ main-wrapper
│  └─ [section class]            ← native Section element; carries ALL its padding
│     └─ container-large         ← or -medium / -small / -semi-full / -full
│        └─ [content class]
│           └─ headings, text, lists, buttons…
└─ footer (outside main)
```

- Section class names follow the naming rule: `section-home_hero` > `home_hero_content`, or on underscore sites `home_hero_section` > `home_hero_content`.
- The section class binds padding-top and padding-bottom to `Section Padding/[small|medium|large]` and padding-left and padding-right to `Spacing/global-padding`. There are no `padding-global` or `padding-section-*` wrapper divs.
- Vertical variations go on the section class as utility combos: `padding-section-top-large`, `padding-section-bottom-small`. Edge-to-edge media: an `is-full-bleed` combo that zeroes the side padding, then `container-full` or `container-semi-full` inside.
- New pages start from `Template / Core Structure`, new sections from `Template / Section`: insert the instance, unlink it, rename the classes. Never edit or delete those two definitions.
- The starter's sample sections (`section_cf-hero`, `section_rename`) are placeholders: list them to the site owner as delete candidates once the real sections exist.

## 2. Spacing (replaces builder section 7)

- One class per decision: `margin-[direction]-[size]` and `padding-[direction]-[size]` (directions top, bottom, left, right, horizontal, vertical, or none for all sides), `gap-[size]` on flex and grid parents, `spacing-clean` to zero a native element's spacing. Never pair a direction class with a size class.
- `spacer-*` classes still ship but are not used. Do not add spacer divs.
- Scale (Layout `Spacing/`): 0 · xxtiny 0.25 · xtiny 0.5 · tiny 0.75 · xxsmall 1 · xsmall 1.25 · small 1.5 · medium 2 · large 3 · xlarge 4 · xxlarge 5 · huge 6 · xhuge 8 · xxhuge 12 rem. **Below `small` these names mean different values than on a v2.1 site**: work from this table, not from memory.
- The steps from `medium` up already shrink at Tablet and Mobile Landscape through the Layout modes, so spacing classes need no breakpoint overrides. A one-off exception is an `is-*` combo, never an edit to the utility.
- Card grids: `grid-autofit-[size]` (empty columns collapse) or `grid-autofill-[size]` (empty columns kept) as a combo on `_list`, or explicit columns per breakpoint when the design fixes the count. `grid-span-full` makes an item span the row.

## 3. Class strategy (adds to builder section 4)

Custom class first, then utilities as combos on top: `home_hero_description text-size-large`, `home_features_list gap-large`. At most two utility combos on one element; one `is-*` variation combo at most. A bare tag that needs nothing else still gets no class.

## 4. Typography (adds to builder section 6)

- Shipped utilities: `text-style-balance`, `text-style-pretty`, `text-style-1line`, `-2lines`, `-3lines`, `text-style-nowrap`, `text-style-allcaps`, `text-style-italic`, `text-style-muted`, `text-style-link`, `text-style-quote`, and the `*-inherit` utilities (`text-color-inherit`, `text-size-inherit`, `text-weight-inherit`, `text-decoration-inherit`, `border-radius-inherit`).
- Set `text-wrap: balance` on the `h1`–`h6` tag styles and `pretty` on the `p` tag style in the style panel, not in an embed.
- Keep the starter's names: `text-weight-normal` (not `-regular`), `text-color-alternate` and `background-color-alternate` (not `-inverse`).

## 5. Themes (replaces the builder's "Dark and brand grounds")

- A dark section is the section class plus the `theme-dark` combo, which switches the Theme collection to Dark Mode for everything inside. A light block inside a dark section takes `theme-light`. No `data-variant` attributes on a v3 site.
- Section backgrounds bind `Background/primary` (or another Theme background), so the mode switch changes them too.
- Selector CSS for what a token cannot reach inside a themed section (`hr`, form fields, image filters, selection colour) goes in `global-styles_custom` under a `THEMES` banner, written against `.theme-dark`.

## 6. Global Styles and Global Scripts (replaces builder section 9)

- **`Global / Styles`** ships on every page with two embeds. `global-styles_default` is Finsweet's: never edit it. `global-styles_custom` holds the site's CSS under comment banners: `BASE` (focus ring bound to the focus token, `b, strong` to the bold weight, `img { max-width: 100%; height: auto }`, the reduced-motion switch with its necessary `!important`), `THEMES`, `CANVAS HOOKS`. Style panel first: only what the panel cannot express goes here.
- **Global Scripts** is ours: create it as a component in the Global group with one Code Embed classed `global-scripts` (`display: none`), placed as the last child of `page-wrapper` on every page. Scripts run inside the `Webflow.push` ready gate (builder section 14).
- Read compiled variable names with `query_variables` before writing them into either embed.

## 7. Setup checklist for a new v3 site

1. Deploy the kit with this layer and the org's naming files.
2. Variables: the `variables` skill section 11.
3. Create `theme-dark` and `theme-light`; create `container-semi-full`, `container-full` and `is-full-bleed` if the design needs them.
4. Fill `global-styles_custom` banners; create the Global Scripts component.
5. Add the State classes section to the Style Guide page (builder section 10a).
6. Rename or replace the starter sample sections; list leftovers as delete candidates, never delete unasked.
7. Test build one section and check: native Section element, padding bound on the section class, one-class spacing, tokens bound, `theme-dark` switching.

## 8. Base Elements on a v3 site (9 Dec 2026)

Built on the first v3 site and checked on the canvas. Group **Base Elements**, classes `component_[name]`, every value a token unless the design has no token for it.

| Component | Root | Props | Variants |
|---|---|---|---|
| Eyebrow | div `component_eyebrow` | Text | none |
| Heading | Heading `component_heading` with two spans: main text, then `component_heading_accent` | Heading, Accent, Show accent (boolean, bound to the accent span's visibility) | H2 (base), H1, H3 to H6; size, line height, weight and tracking bound to the H-level Typography tokens. Display only if the design has a size above H1 |
| Description | Paragraph `component_description` | Text | Medium (base), XLarge, Large, Regular, Small, Tiny, each bound to `Font Size/` |
| Button | Text Link with the starter `button` class (not the Button element, whose `w-button` defaults add padding) | Label, Link | Primary (base), Secondary, plus sizes the design uses |
| Button Group | div `button-group` with a Component Slot labelled `Slot: Buttons` | the slot | none |
| Image | Image `component_image` (contain) | Image, Alt text | none |

- **Accent headings.** When the design colours the end of a heading, use the two-span Heading above, not rich text. Text props trim spaces, so `global-styles_custom` gets `.component_heading_accent::before{content:" "}` under a `BASE ELEMENTS` banner (the space collapses at a line start).
- **Variant classes in embeds.** A variant renders as `class="button w-variant-<variant id>"`. Any embed selector that excludes a variation (`.button:not(.is-secondary)` for a gradient the panel cannot hold) must also exclude the variant class, read off the canvas. Recreating the variant changes the id.
- **API limits, done in the Designer through Claude in Chrome** (proved 10 Dec 2026): a `headingTag` prop cannot be created by the API, so open the Heading component on its base variant, select the root, Settings > Tag > the purple binding dot > New Tag property (name "Heading tag", default 2, tooltip). A slot prop has no name field in the Designer: it shows the slot element's display name (`Slot: Buttons`), so set that with `set_display_name` and skip any rename; the API still reports the internal name "Slot". Starter content for a definition's slot: Properties panel (K) > the slot > Default > Add component, which selects the slot and opens the Components panel; a single click on a component appends it into the slot, then set its Variant and Label in the right panel. The slot tooltip is set in the same Property settings box. Use the edit icon on a component's row in the Components panel or the badge on a selected instance; double-clicking a component in that panel inserts an instance instead. Filling a slot on a page instance also works through the API: `data_component_builder` `insert_in_slot` with the instance id and the slot's display name.
- An instance picks a variant through its Variant prop: `type: "string"`, value = the variant id.

## 9. Component Guide on a v3 site (9 Dec 2026)

Builder section 12b applies, with the v3 nest (the section class carries the padding, no padding wrappers) and the site's naming rule (underscore sites: underscores only). As built on the first v3 site:

```
guide_[group]_section          ← padding bound to Section Padding and global padding
└─ container-large
   └─ guide_[group]_content    ← flex column, gap large, align stretch
      ├─ guide_title
      └─ guide_row ×n          ← guide_row_label + guide_row_list
         └─ guide_item ×n      ← guide_tag + the instance
```

The starter `Template / Section` instance (`section_rename`) left on the guide page is a delete candidate for the site owner, like the other starter samples.
