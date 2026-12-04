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
    label: `https://www.exemplo.gov.pt/servicos/categoria-${Math.floor(i / 10) + 1}/pagina-${i + 1}`,
    value: Math.round(value * 10) / 10,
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
  scaleLabel: (min, max) => `Escala AccessMonitor de ${min} a ${max}`,
  formatValue: (v) => v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  maxVisibleLabels: 12,
  darkTheme: "light",
};

/** Global level: one axis per directory. */
export const Diretorias = {
  args: {
    ...common,
    title: "Nota média por diretoria",
    data: directories,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const figure = canvas.getByRole("figure", { name: "Nota média por diretoria" });

    // Fixed scale: one tick and one label per integer from 1 to 10
    const tickLabels = [...figure.querySelectorAll(".radar-chart__scale text")].map((t) => t.textContent);
    await expect(tickLabels).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    await expect(figure.querySelectorAll(".radar-chart__grid circle")).toHaveLength(9);

    // Long label is shortened in the chart and kept whole in the table
    const axisLabels = [...figure.querySelectorAll(".radar-chart__labels text")].map((t) => t.textContent);
    await expect(axisLabels).toHaveLength(8);
    await expect(axisLabels).toContain("Empresas Públicas…");
    await expect(canvas.getByRole("link", { name: "Empresas Públicas e Entidades Reguladoras" })).toBeInTheDocument();

    // Keyboard: one Tab stop, arrows move between points, tooltip follows focus
    const first = canvas.getByRole("link", { name: "Administração Central: 7,4" });
    first.focus();
    await expect(first).toHaveFocus();
    await expect(await canvas.findByRole("tooltip")).toHaveTextContent("Administração Central7,4");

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
    await waitFor(() => expect(canvas.queryByRole("tooltip")).toBeNull());
    await expect(first).toHaveFocus();
  },
};

/** Website level: 100 pages. Axis labels are hidden (above maxVisibleLabels). */
export const CemPaginas = {
  name: "100 páginas",
  args: {
    ...common,
    title: "Nota média por página",
    labelHeader: "Página",
    data: pages,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const figure = canvas.getByRole("figure", { name: "Nota média por página" });
    await expect(figure.querySelector(".radar-chart__labels")).toBeNull();
    await expect(figure.querySelectorAll(".radar-chart__point")).toHaveLength(100);
    await expect(figure.querySelectorAll('.radar-chart__point[tabindex="0"]')).toHaveLength(1);
    await expect(within(figure).getAllByRole("row")).toHaveLength(101);

    const last = pages[99];
    const first = canvas.getByRole("img", { name: `${pages[0].label}: ${common.formatValue(pages[0].value)}` });
    first.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(canvas.getByRole("img", { name: `${last.label}: ${common.formatValue(last.value)}` })).toHaveFocus();
    await expect(await canvas.findByRole("tooltip")).toHaveTextContent(last.label);
  },
};

/** Directory level, websites as axes, with the table shown visibly. */
export const ComTabelaVisivel = {
  name: "Com tabela visível",
  args: {
    ...common,
    title: "Nota média por sítio web",
    labelHeader: "Sítio web",
    showTable: true,
    data: [
      { label: "portal.exemplo.gov.pt", value: 8.4 },
      { label: "servicos.exemplo.pt", value: 6.1 },
      { label: "agenda.exemplo.pt", value: 4.3 },
      { label: "transparencia.exemplo.gov.pt", value: 9.8 },
      { label: "dados.exemplo.gov.pt", value: 7.0 },
    ],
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

/** Dark theme on the ARTE dark surface. */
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
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "Administração Central: 7,4" })).toHaveFocus();
  },
};

// Stand-in for React Router's Link: receives `to`, renders an <a>
const RouterLink = ({ to, children }) => (
  <a href={to} data-router-link="true">
    {children}
  </a>
);

/** App integration: stable keys, custom link component and client-side navigation. */
export const ComRouterLink = {
  name: "Com linkComponent e onItemNavigate",
  args: {
    ...common,
    title: "Nota média por sítio web",
    labelHeader: "Sítio web",
    showTable: true,
    linkComponent: RouterLink,
    onItemNavigate: fn(),
    data: [
      { key: 11, label: "agenda.exemplo.pt", value: 4.3, href: "/directories/3/websites/11" },
      { key: 12, label: "dados.exemplo.gov.pt", value: 7.0, href: "/directories/3/websites/12" },
      { key: 13, label: "portal.exemplo.gov.pt", value: 8.4, href: "/directories/3/websites/13" },
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const tableLink = canvas.getByRole("link", { name: "agenda.exemplo.pt" });
    await expect(tableLink).toHaveAttribute("data-router-link", "true");
    await expect(tableLink).toHaveAttribute("href", "/directories/3/websites/11");

    const point = canvas.getByRole("link", { name: "dados.exemplo.gov.pt: 7,0" });
    await userEvent.click(point);
    await expect(args.onItemNavigate).toHaveBeenCalledTimes(1);
    await expect(args.onItemNavigate.mock.calls[0][0]).toMatchObject({ key: 12, href: "/directories/3/websites/12" });
  },
};
