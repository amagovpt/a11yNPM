# @a12e/accessmonitor-ds

## 1.5.0

### Minor Changes

- 96695cb: RadarChart: accessibility fixes and a collapsible data table.

  - New `tableMode` prop: `"sr-only" | "visible" | "collapsible"`. Without it, `showTable` still means `"visible"`; otherwise the table becomes `"collapsible"` above `maxVisibleLabels` items (new disclosure button) and stays `"sr-only"` up to that.
  - New `showTableLabel`, `hideTableLabel` (button texts, for i18n) and `defaultTableExpanded` props.
  - New `resolveHref(item) => string` prop, used by the SVG points and the table links (e.g. to add the router basename). `linkComponent` now also receives `tabIndex`; `to` stays the raw `item.href`.
  - `scaleLabel` accepts a string, or `null` / `""` to leave the scale out of the table caption.
  - Links of the visually hidden table are no longer in the Tab order (WCAG 2.4.3).
  - The visually hidden table no longer causes horizontal scrolling at 320 px, and long labels wrap in the visible table (WCAG 1.4.10).
  - Point targets keep at least 24x24 CSS px when the chart shrinks (WCAG 2.5.8).
  - The tooltip can be hovered, and Escape closes it also when opened by hover (WCAG 1.4.13).
  - The tooltip is no longer linked as the point description and the SVG group no longer repeats the figure title (less screen reader verbosity).
  - Markup: the table is now wrapped in `div.radar-chart__table-wrapper`, which carries the `radar-chart__sr-only` class instead of the `<table>`.

## 1.4.0

### Minor Changes

- e58c602: Add `RadarChart` molecule: accessible SVG radar chart with a fixed radial scale (default 1 to 10, AccessMonitor score). Each item of `data` (`{ label, value, href? }`) is one axis. Includes figure/figcaption, an alternative table, keyboard navigation between points (roving tabindex, arrows, Home/End, Escape), tooltips on focus and hover, label truncation, `maxVisibleLabels`, an empty state below 3 items and light/dark themes. All texts are props for i18n.

  Items accept an optional stable `key`. `linkComponent` (e.g. React Router `Link`, receives `to` and `href`) renders the table links, and `onItemNavigate(item, event)` enables client-side navigation from the chart points.

## 1.3.2

### Patch Changes

- 32d0cbf: Footer: adiciona o logo da República Portuguesa ao lado do logo da ARTE, embebido no bundle. No tema escuro o logo é apresentado sobre fundo claro para manter a legibilidade.

## 1.3.1

### Patch Changes

- e68051c: Footer: the ARTE logos (colour and white) are now embedded in the bundle, so the footer shows the logo as soon as the package is installed, without copying files into the app's `public/img`. The `logoSrc` and `logoDarkSrc` props still override the images.

## 1.3.0

### Minor Changes

- e68051c: Footer: add optional `logoSrc` and `logoDarkSrc` props so consuming apps can provide the ARTE logo source when `/img/...` is not served from their public folder. Defaults are unchanged.
- 11cd9b7: `SortingTable` accepts three new props for accessible names that were hardcoded in Portuguese: `itemsPerPageNavLabel` (the `<nav>` around the items-per-page selector), `pagesNavLabel` (the `<nav>` with the page buttons) and `selectAllLabel` (the "select all" checkbox in a `Checkbox` header). Defaults are unchanged (`"itens por página"`, `"páginas"`, `"selecionar registos"`), so existing usages render the same markup. Apps in other languages should pass translated values so screen readers announce these landmarks in the page language (WCAG 3.1.2, 2.4.6).

## 1.2.0

### Minor Changes

- 7f8d7bb: SortingTable: add onSortChange to delegate sorting (server-side) and maxItemsPerPage to cap the items-per-page options

## 1.1.0

### Minor Changes

- d3721c2: remove tfoot

## 1.0.7

### Patch Changes

- e4790ef: remove button to hide menu and improve accessibility

## 1.0.6

### Patch Changes

- d287847: Update table and restructuring the menu

## 1.0.5

### Patch Changes

- de73c47: add last item of pagination as the length of data

## 1.0.4

### Patch Changes

- 450bddb: add config repository in package json

## 1.0.3

### Patch Changes

- aaad2f3: change token to github token
- e76b2e8: update version of package

## 1.0.2

### Patch Changes

- 88fd299: update package json config to solve dependecy conflicts

## 1.0.1

### Patch Changes

- 4569aaf: Set up change set
- 2a0121a: update workflow version
- 91f250a: Remove unecessary commentary and add script to release
