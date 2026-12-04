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

/* Fixed SVG geometry (viewBox units). The SVG scales to its container width. */
const RADIUS = 160;
const LABEL_GAP = 14;
const H_MARGIN = 120;
const V_MARGIN = 34;
const WIDTH = 2 * (RADIUS + H_MARGIN);
const HEIGHT = 2 * (RADIUS + V_MARGIN);
const CX = WIDTH / 2;
const CY = HEIGHT / 2;

const truncate = (text, maxLength) => {
  const value = String(text ?? "");
  if (!maxLength || value.length <= maxLength) return value;
  return `${value.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
};

const isValid = (v) => typeof v === "number" && Number.isFinite(v);

const defaultFormatValue = (value) => String(value);
const defaultScaleLabel = (min, max) => `Escala de ${min} a ${max}`;

/**
 * RadarChart: accessible radar (spider) chart with a fixed radial scale.
 *
 * The radius always shows the scale from `min` (centre) to `max` (outer ring),
 * with one tick and one concentric ring per step, whatever the data. Each axis
 * is one item of `data`; its value is plotted on that axis.
 *
 * Accessibility:
 * - <figure> + <figcaption>, plus an alternative <table> (visually hidden by default)
 * - Points are reachable with Tab (one stop, roving tabindex) and arrow keys,
 *   show a tooltip on focus and hover, and have a visible focus ring
 * - Escape dismisses the tooltip (WCAG 1.4.13)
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
    keyboardHint = "Use as setas para percorrer os pontos do gráfico.",
    noValueText = "n/d",
    scaleLabel = defaultScaleLabel,
    formatValue = defaultFormatValue,
    linkComponent,
    onItemNavigate,
    className = "",
    ...rest
  },
  ref
) {
  const isDark = darkTheme === "dark";
  const id = useId();
  const titleId = `${id}-title`;
  const hintId = `${id}-hint`;
  const captionText = title || datasetLabel;

  const items = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const count = items.length;
  const canDraw = count >= RADAR_MIN_ITEMS;
  const showLabels = count <= maxVisibleLabels;

  const [activeIndex, setActiveIndex] = useState(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const pointRefs = useRef([]);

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

  const showTooltip = useCallback((i) => setActiveIndex(i), []);
  const hideTooltip = useCallback(() => setActiveIndex(null), []);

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
      case "Escape":
        hideTooltip();
        break;
      default:
    }
  };

  const rootClass = ["ama", "radar-chart", isDark ? "dark" : "light", className]
    .filter(Boolean)
    .join(" ");

  // Table labels: a custom link component (e.g. React Router Link) or a plain <a>
  const LinkComponent = linkComponent;
  const renderTableLabel = (item) => {
    if (!item.href) return item.label;
    if (LinkComponent) {
      return (
        <LinkComponent to={item.href} href={item.href}>
          {item.label}
        </LinkComponent>
      );
    }
    return <a href={item.href}>{item.label}</a>;
  };

  // SVG points are native <a>; onItemNavigate lets the app route client-side
  const handlePointClick = (event, item) => {
    if (!onItemNavigate || !item.href) return;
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

  const table = (
    <table
      className={
        showTable || !canDraw
          ? "radar-chart__table"
          : "radar-chart__table radar-chart__sr-only"
      }
    >
      <caption>
        {captionText}
        {captionText ? ". " : ""}
        {scaleLabel(min, max)}
      </caption>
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
            <svg
              className="radar-chart__svg"
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              role="group"
              aria-labelledby={captionText ? titleId : undefined}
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
                  const name = `${item.label}: ${display(item.value)}`;
                  const isActive = activeIndex === i;
                  const tooltipId = `${id}-tooltip`;
                  const common = {
                    className: "radar-chart__point",
                    tabIndex: i === focusIndex ? 0 : -1,
                    "aria-label": name,
                    "aria-describedby": isActive ? tooltipId : undefined,
                    ref: (node) => {
                      pointRefs.current[i] = node;
                    },
                    onFocus: () => {
                      setFocusIndex(i);
                      showTooltip(i);
                    },
                    onBlur: hideTooltip,
                    onMouseEnter: () => showTooltip(i),
                    onMouseLeave: hideTooltip,
                    onKeyDown: (e) => handleKeyDown(e, i),
                  };
                  const content = (
                    <>
                      {/* 24x24 px minimum target (WCAG 2.5.8) */}
                      <circle className="radar-chart__hit" cx={p.x} cy={p.y} r={12} />
                      <circle className="radar-chart__focus-ring" cx={p.x} cy={p.y} r={9} />
                      <circle className="radar-chart__dot" cx={p.x} cy={p.y} r={5} />
                    </>
                  );
                  return item.href ? (
                    <a
                      key={item.key ?? `point-${i}`}
                      href={item.href}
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
              <div
                id={`${id}-tooltip`}
                role="tooltip"
                className="radar-chart__tooltip"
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
  /** Show the alternative table visibly (it is always present for screen readers) */
  showTable: PropTypes.bool,
  /** Screen-reader instruction for keyboard navigation between points */
  keyboardHint: PropTypes.string,
  /** Text shown for items whose value is not a finite number */
  noValueText: PropTypes.string,
  /** Builds the scale description added to the table caption: (min, max) => string */
  scaleLabel: PropTypes.func,
  /** Formats a value for tooltip, accessible name and table: (value) => string */
  formatValue: PropTypes.func,
  /**
   * Component used for links in the alternative table (e.g. React Router `Link`).
   * Receives `to` and `href` (both the item's href) and `children`.
   * Default: a native <a href>.
   */
  linkComponent: PropTypes.elementType,
  /**
   * Called on a plain left click on a point with href: (item, event) => void.
   * When set, the default navigation is prevented so the app can route
   * client-side (e.g. React Router `navigate(item.href)`). Modified clicks
   * (Ctrl, Shift, middle button) keep the native behaviour.
   */
  onItemNavigate: PropTypes.func,
  /** Extra class names for the root <figure> */
  className: PropTypes.string,
};

export default RadarChart;
export { RadarChart };
