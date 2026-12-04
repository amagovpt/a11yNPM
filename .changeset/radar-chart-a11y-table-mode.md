---
"@a12e/accessmonitor-ds": minor
---

RadarChart: accessibility fixes and a collapsible data table.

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
