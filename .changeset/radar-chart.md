---
"@a12e/accessmonitor-ds": minor
---

Add `RadarChart` molecule: accessible SVG radar chart with a fixed radial scale (default 1 to 10, AccessMonitor score). Each item of `data` (`{ label, value, href? }`) is one axis. Includes figure/figcaption, an alternative table, keyboard navigation between points (roving tabindex, arrows, Home/End, Escape), tooltips on focus and hover, label truncation, `maxVisibleLabels`, an empty state below 3 items and light/dark themes. All texts are props for i18n.

Items accept an optional stable `key`. `linkComponent` (e.g. React Router `Link`, receives `to` and `href`) renders the table links, and `onItemNavigate(item, event)` enables client-side navigation from the chart points.
