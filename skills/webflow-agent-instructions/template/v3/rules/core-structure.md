# Core structure (Client-First v3 site)

- Every section follows this exact nesting, no skipped layers and no padding wrappers:
  `page-wrapper > main-wrapper > [section class] > container-[large|medium|small|semi-full|full] > [content class]` (Client-First v3, 9 Dec 2026).
- The section class name follows the site's naming rule: `section-[page]_[element]` with `[page]_[element]_content` inside, or on sites with underscore naming `[page]_[element]_section` with `[page]_[element]_content` inside. A Section Component uses `component_[name]_section` (or `component_[name]`) with `component_[name]_content`.
- The section element is Webflow's native **Section** (`<section>` tag). Its class carries the padding through variables: padding-top and padding-bottom bound to `Section Padding/[small|medium|large]`, padding-left and padding-right bound to `Spacing/global-padding`. Never add `padding-global` or `padding-section-*` wrapper divs on a v3 site.
- A one-off vertical change goes on the section class as a utility combo (`padding-section-top-large`, `padding-section-bottom-small`). An edge-to-edge section zeroes its side padding with an `is-full-bleed` combo and uses `container-full` or `container-semi-full`.
- `container-large` is the default. `container-semi-full` is edge to edge up to 1920px and capped beyond; `container-full` never caps. Both are for media, galleries and strips, never for text.
- Start a page from the shipped `Template / Core Structure` component and a section from `Template / Section`: insert, unlink, rename. Never edit or delete the two template definitions.
- Repeating items (grids, Collection Lists) use `[page]_[element]_list_wrap > _list > _item` (underscore sites: `_list_wrap`, `_list`, `_item` the same). The grid/flex styling lives on `_list`, never on `_wrap` or `_item`.
- Images are wrapped: `[page]_[element]_image_wrap` (or `component_[name]_image_wrap`) around the image element.
- CTAs always sit inside `button-group`, even a single button.
- Semantic HTML: `header` / `nav` / `main` / `section` / `footer` tags; nav and footer sit outside `main-wrapper`; exactly one `h1` per page; no skipped heading levels. When visual size ≠ semantic level, keep the correct tag and style with `heading-style-h*` / `text-size-*` utilities.
- No classless divs that serve no purpose. If you can't say what a div is for, it shouldn't be there.
