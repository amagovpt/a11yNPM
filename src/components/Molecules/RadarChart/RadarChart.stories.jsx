import React from "react";
import { expect, fn, userEvent, within, waitFor } from "@storybook/test";
import { RadarChart } from "./index";

export default {
  title: "components/Molecules/RadarChart",
  component: RadarChart,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible radar chart with a fixed AccessMonitor scale (1 to 10) on the radius. " +
          "Each axis is one item (directory, website or page) and the point on it is that item's average score. " +
          "See the **Guia** page for usage and accessibility notes.",
      },
    },
  },
  argTypes: {
    darkTheme: { control: { type: "select" }, options: ["light", "dark"] },
    tableMode: { control: { type: "select" }, options: [undefined, "sr-only", "visible", "collapsible"] },
  },
};

const directories = [
  { label: "Administração Central", value: 7.4, href: "#administracao-central" },
  { label: "Autarquias Locais", value: 5.9, href: "#autarquias-locais" },
  { label: "Ensino Superior", value: 6.8, href: "#ensino-superior" },
  { label: "Saúde", value: 8.1, href: "#saude" },
  { label: "Regiões Autónomas", value: 4.6, href: "#regioes-autonomas" },
  { label: "Empresas Públicas e Entidades Reguladoras", value: 6.2, href: "#empresas-publicas" },
  { label: "Tribunais", value: 3.8, href: "#tribunais" },
  { label: "Forças de Segurança", value: 9.3, href: "#forcas-seguranca" },
];

// Deterministic pseudo-random scores so the story (and its tests) never change
const pages = Array.from({ length: 100 }, (_, i) => {
  const value = 1 + ((i * 37 + 11) % 90) / 10;
  return {
    key: i + 1,
    label: `https://www.exemplo.gov.pt/servicos/categoria-${Math.floor(i / 10) + 1}/pagina-${i + 1}`,
    value: Math.round(value * 10) / 10,
    href: `#pagina-${i + 1}`,
  };
});

const common = {
  min: 1,
  max: 10,
  stepSize: 1,
  labelHeader: "Diretoria",
  valueHeader: "Nota média",
  datasetLabel: "Nota média (escala AccessMonitor)",
  emptyText: "São precisos pelo menos 3 itens para desenhar o gráfico radar.",
  keyboardHint: "Use as setas para percorrer os pontos do gráfico.",
  showTableLabel: "Mostrar tabela de dados",
  hideTableLabel: "Esconder tabela de dados",
  scaleLabel: (min, max) => `Escala AccessMonitor de ${min} a ${max}`,
  formatValue: (v) => v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  maxVisibleLabels: 12,
  darkTheme: "light",
};

const tooltipOf = (canvasElement) => canvasElement.querySelector('[role="tooltip"]');

// A focusable element after the chart, to check where Tab goes next
const withNextButton = (Story) => (
  <div>
    <Story />
    <button type="button" data-testid="after-chart">
      Elemento seguinte
    </button>
  </div>
);

/** Global level: one axis per directory. Table visually hidden (default up to maxVisibleLabels). */
export const Diretorias = {
  args: {
    ...common,
    title: "Nota média por diretoria",
    data: directories,
  },
  decorators: [withNextButton],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const figure = canvas.getByRole("figure", { name: "Nota média por diretoria" });

    // Fixed scale: one tick and one label per integer from 1 to 10
    const tickLabels = [...figure.querySelectorAll(".radar-chart__scale text")].map((t) => t.textContent);
    await expect(tickLabels).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    await expect(figure.querySelectorAll(".radar-chart__grid circle")).toHaveLength(9);

    // The title names the figure only, not the SVG group as well
    const svg = figure.querySelector("svg");
    await expect(svg).not.toHaveAttribute("aria-labelledby");
    await expect(svg).not.toHaveAttribute("aria-label");

    // Long label is shortened in the chart and kept whole in the hidden table
    const axisLabels = [...figure.querySelectorAll(".radar-chart__labels text")].map((t) => t.textContent);
    await expect(axisLabels).toHaveLength(8);
    await expect(axisLabels).toContain("Empresas Públicas…");
    const tableLink = canvas.getByRole("link", { name: "Empresas Públicas e Entidades Reguladoras" });
    await expect(tableLink).toHaveAttribute("tabindex", "-1");
    await expect(canvas.queryByRole("button", { name: common.showTableLabel })).toBeNull();

    // Keyboard: one Tab stop, arrows move between points, tooltip follows focus
    const first = canvas.getByRole("link", { name: "Administração Central: 7,4" });
    first.focus();
    await expect(first).toHaveFocus();
    await expect(first).not.toHaveAttribute("aria-describedby");
    await waitFor(() => expect(tooltipOf(canvasElement)).toHaveTextContent("Administração Central7,4"));
    await expect(tooltipOf(canvasElement)).toHaveAttribute("aria-hidden", "true");

    await userEvent.keyboard("{ArrowRight}");
    const second = canvas.getByRole("link", { name: "Autarquias Locais: 5,9" });
    await expect(second).toHaveFocus();
    await expect(second).toHaveAttribute("tabindex", "0");
    await expect(first).toHaveAttribute("tabindex", "-1");

    await userEvent.keyboard("{End}");
    await expect(canvas.getByRole("link", { name: "Forças de Segurança: 9,3" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(first).toHaveFocus();

    // Escape dismisses the tooltip without moving focus
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tooltipOf(canvasElement)).toBeNull());
    await expect(first).toHaveFocus();

    // WCAG 2.4.3: Tab leaves the chart straight to the next element
    await userEvent.tab();
    await expect(canvas.getByTestId("after-chart")).toHaveFocus();
  },
};

/** Tooltip opened by hover can be hovered itself and is dismissed with Escape (WCAG 1.4.13). */
export const TooltipPairavel = {
  name: "Tooltip pairável",
  args: {
    ...common,
    title: "Nota média por diretoria",
    data: directories,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const point = canvas.getByRole("link", { name: "Saúde: 8,1" });

    await userEvent.hover(point);
    await waitFor(() => expect(tooltipOf(canvasElement)).toHaveTextContent("Saúde8,1"));

    // Leaving the point for the tooltip keeps it open
    await userEvent.unhover(point);
    await userEvent.hover(tooltipOf(canvasElement));
    await new Promise((r) => setTimeout(r, 300));
    await expect(tooltipOf(canvasElement)).not.toBeNull();

    // Escape closes it, even without keyboard focus on the point
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tooltipOf(canvasElement)).toBeNull());

    // Leaving both the point and the tooltip closes it
    await userEvent.hover(point);
    await waitFor(() => expect(tooltipOf(canvasElement)).not.toBeNull());
    await userEvent.unhover(point);
    await waitFor(() => expect(tooltipOf(canvasElement)).toBeNull());
  },
};

/** Website level: 100 pages. Axis labels hidden and data table collapsible (automatic above maxVisibleLabels). */
export const CemPaginas = {
  name: "100 páginas (tabela recolhível)",
  args: {
    ...common,
    title: "Nota média por página",
    labelHeader: "Página",
    data: pages,
  },
  decorators: [withNextButton],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const figure = canvas.getByRole("figure", { name: "Nota média por página" });
    await expect(figure.querySelector(".radar-chart__labels")).toBeNull();
    await expect(figure.querySelectorAll(".radar-chart__point")).toHaveLength(100);
    await expect(figure.querySelectorAll('.radar-chart__point[tabindex="0"]')).toHaveLength(1);

    // Collapsed: no table, no table links in the Tab order
    const toggle = canvas.getByRole("button", { name: common.showTableLabel });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    const tableId = toggle.getAttribute("aria-controls");
    await expect(canvasElement.querySelector(`[id="${tableId}"]`)).not.toBeVisible();
    await expect(canvas.queryByRole("table")).toBeNull();

    const last = pages[99];
    const first = canvas.getByRole("link", { name: `${pages[0].label}: ${common.formatValue(pages[0].value)}` });
    first.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(canvas.getByRole("link", { name: `${last.label}: ${common.formatValue(last.value)}` })).toHaveFocus();
    await waitFor(() => expect(tooltipOf(canvasElement)).toHaveTextContent(last.label));

    // Tab: point -> disclosure button -> next element
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByTestId("after-chart")).toHaveFocus();

    // Expand with the keyboard: the table and its links become available
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveTextContent(common.hideTableLabel);
    const table = canvas.getByRole("table");
    await expect(table).toBeVisible();
    await expect(within(table).getAllByRole("row")).toHaveLength(101);
    await userEvent.tab();
    await expect(within(table).getByRole("link", { name: pages[0].label })).toHaveFocus();

    // Collapse again
    toggle.focus();
    await userEvent.keyboard(" ");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("table")).toBeNull();
  },
};

/** 320 px wide container (equivalent to 400% zoom): no horizontal scroll, 24 px targets. */
export const Largura320 = {
  name: "Largura de 320 px",
  args: {
    ...common,
    title: "Nota média por diretoria",
    data: directories,
  },
  decorators: [
    (Story) => (
      <div style={{ width: 320, maxWidth: "100%" }} data-testid="frame-320">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const frame = canvas.getByTestId("frame-320");
    // WCAG 1.4.10: nothing wider than the 320 px container (hidden table included)
    await expect(frame.scrollWidth).toBeLessThanOrEqual(320);

    // WCAG 2.5.8: hit area keeps at least 24x24 CSS px when the SVG shrinks
    await waitFor(() => {
      const hit = frame.querySelector(".radar-chart__hit").getBoundingClientRect();
      expect(hit.width).toBeGreaterThanOrEqual(23.9);
      expect(hit.height).toBeGreaterThanOrEqual(23.9);
    });
  },
};

/** 100 pages in 320 px with the table expanded: long URLs wrap instead of scrolling. */
export const CemPaginas320 = {
  name: "100 páginas a 320 px (tabela aberta)",
  args: {
    ...common,
    title: "Nota média por página",
    labelHeader: "Página",
    data: pages,
    defaultTableExpanded: true,
  },
  decorators: Largura320.decorators,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const frame = canvas.getByTestId("frame-320");
    await expect(canvas.getByRole("button", { name: common.hideTableLabel })).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByRole("table")).toBeVisible();
    await expect(frame.scrollWidth).toBeLessThanOrEqual(320);
  },
};

/** Directory level, websites as axes, with the table always shown. */
export const ComTabelaVisivel = {
  name: "Com tabela visível",
  args: {
    ...common,
    title: "Nota média por sítio web",
    labelHeader: "Sítio web",
    tableMode: "visible",
    data: [
      { label: "portal.exemplo.gov.pt", value: 8.4 },
      { label: "servicos.exemplo.pt", value: 6.1 },
      { label: "agenda.exemplo.pt", value: 4.3 },
      { label: "transparencia.exemplo.gov.pt", value: 9.8 },
      { label: "dados.exemplo.gov.pt", value: 7.0 },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("table")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

/** Fewer than 3 items: no polygon. The message and the table are shown instead. */
export const MenosDeTresItens = {
  name: "Menos de 3 itens",
  args: {
    ...common,
    title: "Nota média por sítio web",
    labelHeader: "Sítio web",
    data: [
      { label: "portal.exemplo.gov.pt", value: 8.4 },
      { label: "servicos.exemplo.pt", value: 6.1 },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(common.emptyText)).toBeVisible();
    await expect(canvasElement.querySelector("svg")).toBeNull();
    await expect(canvas.getByRole("table")).toBeVisible();
    await expect(canvas.getAllByRole("row")).toHaveLength(3);
  },
};

/** No data: only the title and the message. */
export const SemDados = {
  name: "Sem dados",
  args: {
    ...common,
    title: "Nota média por diretoria",
    data: [],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(common.emptyText)).toBeVisible();
    await expect(canvas.queryByRole("table")).toBeNull();
    await expect(canvasElement.querySelector("svg")).toBeNull();
  },
};

/** Dark theme on the ARTE dark surface (legacy showTable prop, same as tableMode="visible"). */
export const TemaEscuro = {
  name: "Tema escuro",
  args: {
    ...common,
    title: "Nota média por diretoria",
    data: directories,
    darkTheme: "dark",
    showTable: true,
  },
  decorators: [
    (Story) => (
      <div style={{ backgroundColor: "#2D3241", padding: 24 }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    backgrounds: { default: "dark" },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const figure = canvas.getByRole("figure", { name: "Nota média por diretoria" });
    await expect(figure).toHaveClass("dark");
    await expect(canvas.getByRole("table")).toBeVisible();
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Administração Central: 7,4" })).toHaveFocus();
    // Visible table: its links are in the Tab order
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Administração Central" })).toHaveFocus();
  },
};

// Stand-in for React Router's Link inside a router with basename "/ams":
// receives `to` and builds its own href, like the real Link
const RouterLink = ({ to, href: _ignored, children, ...rest }) => (
  <a href={`/ams${to}`} data-router-link="true" data-to={to} {...rest}>
    {children}
  </a>
);

/** App integration: stable keys, custom link component, router basename and client-side navigation. */
export const ComRouterLink = {
  name: "Com linkComponent, resolveHref e onItemNavigate",
  args: {
    ...common,
    title: "Nota média por sítio web (escala de 1 a 10)",
    scaleLabel: null,
    labelHeader: "Sítio web",
    tableMode: "visible",
    linkComponent: RouterLink,
    resolveHref: (item) => `/ams${item.href}`,
    onItemNavigate: fn(),
    data: [
      { key: 11, label: "agenda.exemplo.pt", value: 4.3, href: "/directories/3/websites/11" },
      { key: 12, label: "dados.exemplo.gov.pt", value: 7.0, href: "/directories/3/websites/12" },
      { key: 13, label: "portal.exemplo.gov.pt", value: 8.4, href: "/directories/3/websites/13" },
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // scaleLabel={null}: the caption is the title only
    await expect(canvasElement.querySelector("caption")).toHaveTextContent(/^Nota média por sítio web \(escala de 1 a 10\)$/);

    const tableLink = canvas.getByRole("link", { name: "agenda.exemplo.pt" });
    await expect(tableLink).toHaveAttribute("data-router-link", "true");
    await expect(tableLink).toHaveAttribute("data-to", "/directories/3/websites/11");
    await expect(tableLink).toHaveAttribute("href", "/ams/directories/3/websites/11");

    // Points are native <a>: resolveHref gives them the full path
    const point = canvas.getByRole("link", { name: "dados.exemplo.gov.pt: 7,0" });
    await expect(point).toHaveAttribute("href", "/ams/directories/3/websites/12");
    await userEvent.click(point);
    await expect(args.onItemNavigate).toHaveBeenCalledTimes(1);
    await expect(args.onItemNavigate.mock.calls[0][0]).toMatchObject({ key: 12, href: "/directories/3/websites/12" });
  },
};
