---
name: variables
description: The site's variable (design token) system on a Client-First v3 site. Finsweet's five shipped collections (Base, Theme, Typography, Layout, Sizes) plus Animation and Components, Title Case groups, manual breakpoint modes on Typography and Layout applied on the body tag, Base and Dark modes on Theme. Reference this skill before touching the Variables panel, binding a value in the style panel, proposing a new token, or reading a token from custom code.
---

# Variables (Client-First v3 site)

Every value that repeats lives in a variable. The style panel holds bindings, not raw values. This skill is the token map; the `client-first-builder` and `client-first-v3` skills say where to bind them. Where this skill and an older note disagree on a v3 site, this skill wins.

## 1. The collections

The v3 starter ships the first five, already bound to the utilities and tags. Keep them and extend them; never rebuild them.

| # | Collection | Holds | Modes | Bind to elements? |
|---|---|---|---|---|
| 1 | **Base** | Colour ramps, font families, font weights, line heights, letter spacing | none | **Never.** Source values only. |
| 2 | **Theme** | Colour by role: `Background/`, `Border/`, `Text/`, `Link/`, `Button Primary/`, `Button Secondary/`, `System/` | Base mode, Dark Mode | Yes |
| 3 | **Typography** | `Body/`, `H1/` to `H6/` (font size, weight, line height, letter spacing), `Font Size/tiny…large` | Desktop, Tablet, Mobile Landscape | Yes |
| 4 | **Layout** | `Spacing/` scale and `Spacing/global-padding`, `Section Padding/small…large` | Desktop, Tablet, Mobile Landscape | Yes |
| 5 | **Sizes** | `Container/`, `Max Width/`, `Grid Columns/`, `Border Radius/`, `Focus/`, `Icon/` | none | Yes |
| 6 | **Animation** (ours) | The IX3 timing table | none | No |
| 7 | **Components** (ours) | Component knobs, `Button/` at setup | none | Yes |

## 2. Names

- Groups are **Title Case**, names lowercase with hyphens, as the starter ships them: `Spacing/medium`, `Text/primary`, `Button Primary/background-hover`, `H1/h1-font-size`, `Font Size/large`. New tokens follow the same pattern; a name does not repeat its group unless the style panel needs the context (`H2/h2-font-size`).
- Base colours are named by what they are (`Gold/500`, `Ink/900`), never by role. Theme names are by role (`Background/primary`) and never name a colour.
- Compiled CSS names come from the live site, never guessed: read them with `query_variables` (Theme compiles as `--_theme---text--primary`; Base colours compile without the collection prefix, `--gold--500`).

## 3. Breakpoint modes (verified on a v3 clone, 9 Dec 2026)

- Typography and Layout carry **manual** modes, Tablet and Mobile Landscape, applied on the **`body` tag** at `medium` (991) and `small` (767) with `data_style_tool` > `set_style_variable_mode`. The starter ships them applied; check with `get_style_variable_modes` on `body` per breakpoint before changing anything.
- One breakpoint can drive one collection's automatic modes only, so never convert these to automatic modes.
- There is **no Mobile Portrait mode**: 479 and below inherit Mobile Landscape. Add a `Mobile Portrait` mode to Typography and Layout (manual, applied on `body` at `tiny`) only when the design needs smaller values below 479, and log it.
- Values override downward from Desktop. No mode above Desktop; add a 1280 breakpoint only when a design needs it, with the site owner's word.

## 4. Base

- Replace the starter's placeholder colours (`Brand/`, `Neutral/`, `Others/`) with the client palette: full ramps 50 to 900 (neutral 0 to 950) grouped by hue, anchored on the design file's swatches, gaps generated in OKLCH. Theme aliases only the real swatches.
- Order: create the ramps, re-point every Theme token to them, then check no style, alias or embed still uses a starter colour before removing it. Leftover placeholder colours are a bug.
- `Font Family/heading` and `Font Family/body` take the site's fonts. The `Font Weight/`, `Line Height/` and `Letter Spacing/` groups stay as shipped; add a step only when the design needs it.

## 5. Theme

- Every value aliases a Base colour. Extend the shipped groups as the design needs: `Background/brand`, `Text/muted`, `Border/focus`, `Surface/card`, `Surface/shadow-tint` (the colour inside a box-shadow; tinted shadows, never grey).
- **Dark Mode ships empty.** Fill it from day one for every token a dark section uses, so a dark section is a mode switch, never a second class set.
- Sections switch mode through two utility classes we create, because the starter does not ship them: `theme-dark` (Theme set to Dark Mode with `set_style_variable_mode`) and `theme-light` (Theme set to Base mode, for a light block inside a dark one). Apply them as a combo on the section class. Read back with `get_style_variable_modes`.
- Hover is a CSS state, not a mode: bind `Button Primary/background` on the default state and `Button Primary/background-hover` inside the class's Hover state.

## 6. Typography

- Tags (`body`, `h1` to `h6`) are styled through the `Body/` and `H1/`…`H6/` groups. Utilities `heading-style-h1…h6` bind the same tokens; `text-size-tiny / small / regular / medium / large` bind `Font Size/` (0.75 / 0.875 / 1 / 1.25 / 1.5rem shipped).
- Set each value per mode from the design. Add `Font Size/xlarge` and a `text-size-xlarge` class only when the design has a size above large.

## 7. Layout

- `Spacing/` is the scale every spacing class and `gap-*` class binds: 0 · xxtiny 0.25 · xtiny 0.5 · tiny 0.75 · xxsmall 1 · xsmall 1.25 · small 1.5 · medium 2 · large 3 · xlarge 4 · xxlarge 5 · huge 6 · xhuge 8 · xxhuge 12 rem, shrinking per mode from `medium` up. Adjust the mode values to the design rather than adding new names.
- `Spacing/global-padding` is the side gutter on every section class (2.5 / 2.5 / 1.25rem shipped).
- `Section Padding/small / medium / large` is the vertical padding on section classes (3 / 5 / 8rem desktop shipped). Set the values to the design.
- Rhythm inside a header block uses the scale directly: eyebrow to heading `xtiny`, heading to paragraph `xxsmall`, paragraph to button group `medium`, header block to grid `large`, unless the design says otherwise.

## 8. Sizes

- `Container/small / medium / large` 48 / 64 / 80rem are bound by the container classes. Add `Container/semi-full` 120rem for `container-semi-full`; `container-full` has no cap and no token.
- `Max Width/xxsmall…xxlarge`, `Grid Columns/` (the `grid-autofit-*` / `grid-autofill-*` minimum column widths), `Border Radius/small / medium / large`, `Focus/width / offset`, `Icon/small / medium / large`. Add `Border Radius/round` 62.5rem for pill buttons when the design uses them.

## 9. Animation (ours; static, the timing table for IX3)

Webflow has no time or easing type, so durations are Numbers in seconds and distances are Sizes. Neither the Interactions panel nor the transition panel can bind a variable to a duration, so these tokens are the values every IX3 preset is authored to (`interactions` skill, section 7). Changing one means re-authoring the presets that use it, logged.

```
Duration/   instant 0.15 · fast 0.25 · base 0.6 · slow 1 · slower 2.4        seconds
Stagger/    fine 0.02 · tight 0.05 · base 0.1 · loose 0.2
Distance/   fade-up 1.5rem · fade-up-large 3rem · hover-lift 0.25rem · slide-in 2rem
Scale/      hover 1.03 · press 0.97 · reveal 0.95 · pulse 1.04 · ring 1.4
Marquee/    speed 40                                                            px per second
Parallax/   amount 0.1                                                          ratio of travel each way
```

## 10. Components (ours; on demand)

Only `Button/` exists at setup. Add a group when a component needs a knob that must vary independently of the global token. Component tokens alias Theme, Layout or Sizes, never Base.

```
Button/   padding-y -> Spacing/xtiny (0.5) · padding-x -> Spacing/xxsmall (1)
          radius -> Border Radius/round (pill sites) or Border Radius/medium · gap -> Spacing/xtiny
later:    Card/padding · Card/radius · Input/height · Input/radius · Nav/link-gap
```

## 11. Setup order (MCP)

1. `get_variable_collections`, `get_variables` per collection, `get_style_variable_modes` on `body` at `medium`, `small`, `tiny`. Record the ids in the project build notes.
2. Base: client ramps and fonts (static values; keep create batches near 20 actions; send `rgba(...)` as `static_value`).
3. Theme: re-point the shipped tokens, add the role tokens the design needs, fill **Dark Mode**.
4. Typography and Layout: set Desktop, Tablet and Mobile Landscape values from the design.
5. Sizes: containers, radius, icons; add `Container/semi-full`.
6. `create_variable_collection` Animation and Components, then `reorder_variable_collection` so the order reads Base, Theme, Typography, Layout, Sizes, Animation, Components.
7. Create `theme-dark` and `theme-light` and set their Theme mode.
8. Remove the starter placeholder colours once nothing uses them, after the site owner's word.

## 12. Adding or changing a token

If a needed value does not exist, propose it to the site owner: name, collection, group, value, modes, where it is used. Never hardcode in the meantime. Renames go through `rename_variable`, so bindings survive. Never delete a token that may be bound; rename it with a `deprecated-` prefix and report it.
