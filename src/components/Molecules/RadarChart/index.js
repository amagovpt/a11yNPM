import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import { scaleLinear } from "d3-scale";
import { range } from "d3-array";
import "./styles.css";

/** Minimum number of items needed to draw a polygon. */
export const RADAR_MIN_ITEMS = 3;

/** Accepted values of `tableMode`. */
export const RADAR_TABLE_MODES = ["sr-only", "visible", "collapsible"];

/* Fixed SVG geometry (viewBox units). The SVG scales to its container width. */
const RADIUS = 160;
const LABEL_GAP = 14;
const H_MARGIN = 120;
const V_MARGIN = 34;
const WIDTH = 2 * (RADIUS + H_MARGIN);
const HEIGHT = 2 * (RADIUS + V_MARGIN);
const CX = WIDTH / 2;
const CY = HEIGHT / 2;

/* Point sizes in CSS px, kept whatever the rendered width of the SVG. */
const HIT_RADIUS_PX = 12; // 24x24 CSS px target (WCAG 2.5.8)
const RING_RADIUS_PX = 8;
const DOT_RADIUS_PX = 4;
/* Floor in viewBox units: points never get smaller than at full width. */
const HIT_RADIUS_MIN = 12;
const RING_RADIUS_MIN = 9;
const DOT_RADIUS_MIN = 5;
/* Delay before hiding the tooltip when the pointer leaves a point, so the
   pointer can reach the tooltip (WCAG 1.4.13, hoverable). */
const TOOLTIP_HIDE_DELAY = 150;

const truncate = (text, maxLength) => {
  const value = String(text ?? "");
  if (!maxLength || value.length <= maxLength) return value;
  return `${value.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
};

const isValid = (v) => typeof v === "number" && Number.isFinite(v);

const defaultFormatValue = (value) => String(value);
const defaultScaleLabel = (min, max) => `Escala de ${min} a ${max}`;

/* Effective table mode: an explicit tableMode wins, then showTable, then
   "collapsible" above maxVisibleLabels items, otherwise "sr-only". */
const resolveTableMode = (tableMode, showTable, count, maxVisibleLabels) => {
  if (RADAR_TABLE_MODES.includes(tableMode)) return tableMode;
  if (showTable) return "visible";
  return count > maxVisibleLabels ? "collapsible" : "sr-only";
};

/* viewBox units per CSS px of the rendered SVG (1 when it is 560 px wide). */
const useViewBoxScale = (svgRef, enabled) => {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = svgRef.current;
    if (!enabled || !node) return undefined;
    const update = () => {
      const width = node.getBoundingClientRect().width;
      if (width > 0) setScale(WIDTH / width);
    };
    update();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [svgRef, enabled]);
  return scale;
};

/**
 * RadarChart: accessible radar (spider) chart with a fixed radial scale.
 *
 * The radius always shows the scale from `min` (centre) to `max` (outer ring),
 * with one tick and one concentric ring per step, whatever the data. Each axis
 * is one item of `data`; its value is plotted on that axis.
 *
 * Accessibility:
 * - <figure> + <figcaption>, plus an alternative <table> that is visually
 *   hidden, visible, or collapsible behind a disclosure button (`tableMode`)
 * - Links of a visually hidden table stay out of the Tab order (WCAG 2.4.3)
 * - Points are reachable with Tab (one stop, roving tabindex) and arrow keys,
 *   show a tooltip on focus and hover, and have a visible focus ring
 * - Point targets are at least 24x24 CSS px at any width (WCAG 2.5.8)
 * - The tooltip can be hovered and is dismissed with Escape (WCAG 1.4.13)
 * - Decorative SVG parts are aria-hidden; text comes from props (i18n)
 */
const RadarChart = forwardRef(function RadarChart(
  {
    data = [],
    min = 1,
    max = 10,
    stepSize = 1,
    title = "",
    datasetLabel = "",
    labelHeader = "Nome",
    valueHeader = "Nota",
    darkTheme = "light",
    emptyText = "Não existem dados suficientes para desenhar o gráfico.",
    maxVisibleLabels = 12,
    labelMaxLength = 18,
    showTable = false,
    tableMode,
    showTableLabel = "Mostrar tabela de dados",
    hideTableLabel = "Esconder tabela de dados",
    defaultTableExpanded = false,
    keyboardHint = "Use as setas para percorrer os pontos do gráfico.",
    noValueText = "n/d",
    scaleLabel = defaultScaleLabel,
    formatValue = defaultFormatValue,
    linkComponent,
    onItemNavigate,
    resolveHref,
    className = "",
    ...rest
  },
  ref
) {
  const isDark = darkTheme === "dark";
  const id = useId();
  const titleId = `${id}-title`;
  const hintId = `${id}-hint`;
  const tableId = `${id}-table`;
  const tooltipId = `${id}-tooltip`;
  const captionText = title || datasetLabel;

  const items = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const count = items.length;
  const canDraw = count >= RADAR_MIN_ITEMS;
  const showLabels = count <= maxVisibleLabels;

  const [activeIndex, setActiveIndex] = useState(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [tableExpanded, setTableExpanded] = useState(defaultTableExpanded);
  const pointRefs = useRef([]);
  const svgRef = useRef(null);
  const hideTimer = useRef(null);

  // Fewer than 3 items: the table replaces the chart, so it is always visible
  const mode = canDraw
    ? resolveTableMode(tableMode, showTable, count, maxVisibleLabels)
    : "visible";

  const vbScale = useViewBoxScale(svgRef, canDraw);
  const hitR = Math.max(HIT_RADIUS_MIN, HIT_RADIUS_PX * vbScale);
  const ringR = Math.max(RING_RADIUS_MIN, RING_RADIUS_PX * vbScale);
  const dotR = Math.max(DOT_RADIUS_MIN, DOT_RADIUS_PX * vbScale);

  // Keep the roving tab stop inside the data range when data changes
  useEffect(() => {
    if (focusIndex > count - 1) setFocusIndex(0);
    if (activeIndex !== null && activeIndex > count - 1) setActiveIndex(null);
  }, [count, focusIndex, activeIndex]);

  const rScale = useMemo(
    () => scaleLinear().domain([min, max]).range([0, RADIUS]).clamp(true),
    [min, max]
  );

  // One tick per step, always from min to max (fixed AccessMonitor scale)
  const ticks = useMemo(() => {
    const step = stepSize > 0 ? stepSize : 1;
    return range(min, max + step / 2, step).map((t) => +t.toFixed(6));
  }, [min, max, stepSize]);

  const display = (v) => (isValid(v) ? formatValue(v) : noValueText);

  const angleFor = (i) => (2 * Math.PI * i) / count - Math.PI / 2;

  const points = useMemo(
    () =>
      items.map((item, i) => {
        const angle = (2 * Math.PI * i) / count - Math.PI / 2;
        const r = rScale(isValid(item.value) ? item.value : min);
        return { x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle) };
      }),
    [items, count, rScale, min]
  );

  const cancelHide = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const showTooltip = useCallback(
    (i) => {
      cancelHide();
      setActiveIndex(i);
    },
    [cancelHide]
  );

  const hideTooltip = useCallback(() => {
    cancelHide();
    setActiveIndex(null);
  }, [cancelHide]);

  // The pointer left a point or the tooltip: hide after a short delay, unless
  // it comes back to either of them or the point still has keyboard focus
  const scheduleHide = useCallback(() => {
    cancelHide();
    hideTimer.current = setTimeout(() => {
      hideTimer.current = null;
      setActiveIndex((current) => {
        if (current === null) return null;
        const node = pointRefs.current[current];
        return node && node === document.activeElement ? current : null;
      });
    }, TOOLTIP_HIDE_DELAY);
  }, [cancelHide]);

  useEffect(() => cancelHide, [cancelHide]);

  // Escape dismisses the tooltip, whether it was opened by focus or by hover
  // (WCAG 1.4.13)
  useEffect(() => {
    if (activeIndex === null) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" || event.key === "Esc") hideTooltip();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, hideTooltip]);

  const moveFocus = (next) => {
    const target = (next + count) % count;
    setFocusIndex(target);
    const node = pointRefs.current[target];
    if (node && typeof node.focus === "function") node.focus();
  };

  const handleKeyDown = (event, i) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        moveFocus(i + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        moveFocus(i - 1);
        break;
      case "Home":
        event.preventDefault();
        moveFocus(0);
        break;
      case "End":
        event.preventDefault();
        moveFocus(count - 1);
        break;
      default:
    }
  };

  const rootClass = ["ama", "radar-chart", isDark ? "dark" : "light", className]
    .filter(Boolean)
    .join(" ");

  // Href of an item, optionally resolved by the app (e.g. router basename)
  const hrefFor = (item) =>
    (resolveHref ? resolveHref(item) : item.href) || undefined;

  // Table labels: a custom link component (e.g. React Router Link) or a plain <a>.
  // Links of a visually hidden table stay out of the Tab order (WCAG 2.4.3).
  const LinkComponent = linkComponent;
  const tableLinkTabIndex = mode === "sr-only" ? -1 : undefined;
  const renderTableLabel = (item) => {
    const href = hrefFor(item);
    if (!href) return item.label;
    if (LinkComponent) {
      return (
        <LinkComponent
          to={item.href ?? href}
          href={href}
          tabIndex={tableLinkTabIndex}
        >
          {item.label}
        </LinkComponent>
      );
    }
    return (
      <a href={href} tabIndex={tableLinkTabIndex}>
        {item.label}
      </a>
    );
  };

  // SVG points are native <a>; onItemNavigate lets the app route client-side
  const handlePointClick = (event, item) => {
    if (!onItemNavigate || !hrefFor(item)) return;
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    onItemNavigate(item, event);
  };

  const scaleText =
    typeof scaleLabel === "function" ? scaleLabel(min, max) : scaleLabel;
  const captionContent = [captionText, scaleText].filter(Boolean).join(". ");
  const collapsed = mode === "collapsible" && !tableExpanded;

  const table = (
    <div
      id={tableId}
      className={
        mode === "sr-only"
          ? "radar-chart__table-wrapper radar-chart__sr-only"
          : "radar-chart__table-wrapper"
      }
      hidden={collapsed || undefined}
    >
      <table className="radar-chart__table">
        {captionContent && <caption>{captionContent}</caption>}
        <thead>
          <tr>
            <th scope="col">{labelHeader}</th>
            <th scope="col">{valueHeader}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={item.key ?? `${item.label}-${i}`}>
              <th scope="row">{renderTableLabel(item)}</th>
              <td>{display(item.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const tableToggle = mode === "collapsible" && (
    <button
      type="button"
      className="radar-chart__table-toggle"
      aria-expanded={tableExpanded}
      aria-controls={tableId}
      onClick={() => setTableExpanded((v) => !v)}
    >
      {tableExpanded ? hideTableLabel : showTableLabel}
    </button>
  );

  const active = activeIndex !== null ? items[activeIndex] : null;
  const activePoint = activeIndex !== null ? points[activeIndex] : null;

  return (
    <figure
      ref={ref}
      className={rootClass}
      aria-labelledby={captionText ? titleId : undefined}
      {...rest}
    >
      {captionText && (
        <figcaption id={titleId} className="radar-chart__title">
          {captionText}
        </figcaption>
      )}

      {count === 0 && <p className="radar-chart__empty">{emptyText}</p>}

      {count > 0 && !canDraw && (
        <>
          <p className="radar-chart__empty">{emptyText}</p>
          {table}
        </>
      )}

      {canDraw && (
        <>
          {datasetLabel && (
            <div className="radar-chart__legend" aria-hidden="true">
              <span className="radar-chart__legend-swatch" />
              <span className="radar-chart__legend-text">{datasetLabel}</span>
            </div>
          )}

          <p id={hintId} className="radar-chart__sr-only">
            {keyboardHint}
          </p>

          <div className="radar-chart__canvas" style={{ maxWidth: WIDTH }}>
            {/* No name of its own: the figure already carries the title */}
            <svg
              ref={svgRef}
              className="radar-chart__svg"
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              role="group"
              aria-describedby={hintId}
              focusable="false"
            >
              {/* Concentric grid: one ring per step above min (min is the centre) */}
              <g className="radar-chart__grid" aria-hidden="true">
                {ticks
                  .filter((t) => t > min)
                  .map((t) => (
                    <circle key={`ring-${t}`} cx={CX} cy={CY} r={rScale(t)} />
                  ))}
                {showLabels &&
                  items.map((_, i) => {
                    const a = angleFor(i);
                    return (
                      <line
                        key={`spoke-${i}`}
                        x1={CX}
                        y1={CY}
                        x2={CX + RADIUS * Math.cos(a)}
                        y2={CY + RADIUS * Math.sin(a)}
                      />
                    );
                  })}
              </g>

              {/* Data polygon */}
              <polygon
                className="radar-chart__area"
                aria-hidden="true"
                points={points.map((p) => `${p.x},${p.y}`).join(" ")}
              />

              {/* Fixed radial scale: tick + number per step, along the top radius */}
              <g className="radar-chart__scale" aria-hidden="true">
                <line x1={CX} y1={CY} x2={CX} y2={CY - RADIUS} />
                {ticks.map((t) => (
                  <g key={`tick-${t}`}>
                    <line
                      x1={CX - 4}
                      x2={CX + 4}
                      y1={CY - rScale(t)}
                      y2={CY - rScale(t)}
                    />
                    <text
                      x={CX + 7}
                      y={CY - rScale(t)}
                      dominantBaseline="middle"
                    >
                      {t}
                    </text>
                  </g>
                ))}
              </g>

              {/* Axis labels (shortened; full text in tooltip and table) */}
              {showLabels && (
                <g className="radar-chart__labels" aria-hidden="true">
                  {items.map((item, i) => {
                    const a = angleFor(i);
                    const cos = Math.cos(a);
                    const sin = Math.sin(a);
                    const anchor =
                      Math.abs(cos) < 0.1 ? "middle" : cos > 0 ? "start" : "end";
                    const baseline =
                      Math.abs(sin) < 0.1 ? "middle" : sin > 0 ? "hanging" : "auto";
                    return (
                      <text
                        key={item.key ?? `label-${i}`}
                        x={CX + (RADIUS + LABEL_GAP) * cos}
                        y={CY + (RADIUS + LABEL_GAP) * sin}
                        textAnchor={anchor}
                        dominantBaseline={baseline}
                      >
                        {truncate(item.label, labelMaxLength)}
                      </text>
                    );
                  })}
                </g>
              )}

              {/* Focusable points */}
              <g className="radar-chart__points">
                {items.map((item, i) => {
                  const p = points[i];
                  const href = hrefFor(item);
                  const common = {
                    className: "radar-chart__point",
                    tabIndex: i === focusIndex ? 0 : -1,
                    // The name already holds label and value; the tooltip shows
                    // the same text, so it is not linked as a description
                    "aria-label": `${item.label}: ${display(item.value)}`,
                    ref: (node) => {
                      pointRefs.current[i] = node;
                    },
                    onFocus: () => {
                      setFocusIndex(i);
                      showTooltip(i);
                    },
                    onBlur: hideTooltip,
                    onMouseEnter: () => showTooltip(i),
                    onMouseLeave: scheduleHide,
                    onKeyDown: (e) => handleKeyDown(e, i),
                  };
                  const content = (
                    <>
                      {/* At least 24x24 CSS px target at any width (WCAG 2.5.8) */}
                      <circle className="radar-chart__hit" cx={p.x} cy={p.y} r={hitR} />
                      <circle className="radar-chart__focus-ring" cx={p.x} cy={p.y} r={ringR} />
                      <circle className="radar-chart__dot" cx={p.x} cy={p.y} r={dotR} />
                    </>
                  );
                  return href ? (
                    <a
                      key={item.key ?? `point-${i}`}
                      href={href}
                      onClick={(e) => handlePointClick(e, item)}
                      {...common}
                    >
                      {content}
                    </a>
                  ) : (
                    <g key={item.key ?? `point-${i}`} role="img" {...common}>
                      {content}
                    </g>
                  );
                })}
              </g>
            </svg>

            {active && activePoint && (
              // Same text as the point's accessible name: hidden from assistive
              // technology so it is not read twice
              <div
                id={tooltipId}
                role="tooltip"
                aria-hidden="true"
                className="radar-chart__tooltip"
                onMouseEnter={cancelHide}
                onMouseLeave={scheduleHide}
                style={{
                  left: `${(activePoint.x / WIDTH) * 100}%`,
                  top: `${(activePoint.y / HEIGHT) * 100}%`,
                }}
              >
                <span className="radar-chart__tooltip-label">{active.label}</span>
                <span className="radar-chart__tooltip-value">
                  {display(active.value)}
                </span>
              </div>
            )}
          </div>

          {tableToggle}
          {table}
        </>
      )}
    </figure>
  );
});

RadarChart.propTypes = {
  /** Items, one per axis: optional stable `key`, `label` (full text), `value` (number) and optional `href` */
  data: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      label: PropTypes.string.isRequired,
      value: PropTypes.number,
      href: PropTypes.string,
    })
  ),
  /** Value at the centre of the chart (start of the fixed scale) */
  min: PropTypes.number,
  /** Value at the outer ring (end of the fixed scale) */
  max: PropTypes.number,
  /** Distance between ticks and concentric rings */
  stepSize: PropTypes.number,
  /** Chart title, rendered as <figcaption> and used as table caption */
  title: PropTypes.string,
  /** Series name, shown in the legend */
  datasetLabel: PropTypes.string,
  /** Header of the name column in the alternative table */
  labelHeader: PropTypes.string,
  /** Header of the value column in the alternative table */
  valueHeader: PropTypes.string,
  /** Theme: "light" or "dark" */
  darkTheme: PropTypes.oneOf(["light", "dark"]),
  /** Message shown when there are fewer than 3 items */
  emptyText: PropTypes.node,
  /** Above this number of items the axis labels and spokes are not drawn */
  maxVisibleLabels: PropTypes.number,
  /** Maximum characters of an axis label before it is shortened with an ellipsis */
  labelMaxLength: PropTypes.number,
  /** Legacy shortcut for `tableMode="visible"`. Ignored when `tableMode` is set. */
  showTable: PropTypes.bool,
  /**
   * How the alternative table is shown:
   * "sr-only" (visually hidden, read by screen readers, links out of the Tab order),
   * "visible" (always shown) or "collapsible" (behind a show/hide button).
   * Default: "visible" when `showTable`, otherwise "collapsible" above
   * `maxVisibleLabels` items and "sr-only" up to that. With fewer than 3 items
   * the table is always visible.
   */
  tableMode: PropTypes.oneOf(RADAR_TABLE_MODES),
  /** Button text while the collapsible table is hidden */
  showTableLabel: PropTypes.string,
  /** Button text while the collapsible table is shown */
  hideTableLabel: PropTypes.string,
  /** Initial state of the collapsible table */
  defaultTableExpanded: PropTypes.bool,
  /** Screen-reader instruction for keyboard navigation between points */
  keyboardHint: PropTypes.string,
  /** Text shown for items whose value is not a finite number */
  noValueText: PropTypes.string,
  /**
   * Scale description added to the table caption after the title:
   * (min, max) => string, or a string. Pass null or "" to omit it, for example
   * when the title already mentions the scale.
   */
  scaleLabel: PropTypes.oneOfType([PropTypes.func, PropTypes.string]),
  /** Formats a value for tooltip, accessible name and table: (value) => string */
  formatValue: PropTypes.func,
  /**
   * Component used for links in the alternative table (e.g. React Router `Link`).
   * Receives `to` (the raw `item.href`), `href` (the resolved href), `tabIndex`
   * and `children`. Default: a native <a href>.
   */
  linkComponent: PropTypes.elementType,
  /**
   * Called on a plain left click on a point with href: (item, event) => void.
   * When set, the default navigation is prevented so the app can route
   * client-side (e.g. React Router `navigate(item.href)`). Modified clicks
   * (Ctrl, Shift, middle button) keep the native behaviour.
   */
  onItemNavigate: PropTypes.func,
  /**
   * Builds the href of the SVG points and of the table links: (item) => string.
   * Use it to add the router basename, so that native <a> (points, Ctrl+click,
   * open in new tab) get the full path. Default: `item.href`. A falsy result
   * renders the item without a link.
   */
  resolveHref: PropTypes.func,
  /** Extra class names for the root <figure> */
  className: PropTypes.string,
};

export default RadarChart;
export { RadarChart };
