import React, { useState } from "react";
import { expect, fn, userEvent, within, waitFor } from "@storybook/test";
import { FileInput } from "./index";

export default {
  title: "components/Atoms/FileInput",
  component: FileInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible file input: native `<input type=\"file\">` with a visible label, hint and error linked " +
          "with `aria-describedby`, and an announced list of the chosen files. " +
          "See the **Guia** page for usage and accessibility notes.",
      },
    },
  },
  argTypes: {
    darkTheme: { control: { type: "select" }, options: ["light", "dark"] },
  },
  args: {
    onChange: fn(),
  },
};

const MAX_SIZE = 15 * 1024 * 1024;

// File with a given size, without allocating the bytes
const makeFile = (name, size, type = "application/json") => {
  const file = new File(["{}"], name, { type, lastModified: 0 });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

const common = {
  label: "Relatórios da extensão",
  selectedFilesLabel: "Ficheiros escolhidos",
  selectionStatus: (files) =>
    files.length === 1
      ? `1 ficheiro escolhido: ${files[0].name}`
      : `${files.length} ficheiros escolhidos: ${files.map((f) => f.name).join(", ")}`,
  darkTheme: "light",
};

// The label may end with the required mark, hidden from screen readers
const inputOf = (canvasElement) => {
  const input = canvasElement.querySelector('input[type="file"]');
  expect(input).toHaveAccessibleName(common.label);
  return input;
};

// A focusable element before the field, to start keyboard tests from it
const withPreviousButton = (Story) => (
  <div>
    <button type="button" data-testid="before-field">
      Elemento anterior
    </button>
    <Story />
  </div>
);

/** Only the label. One file, any type. */
export const Predefinido = {
  args: { ...common },
  decorators: [withPreviousButton],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = inputOf(canvasElement);
    await expect(input).toHaveAttribute("type", "file");
    await expect(input).not.toHaveAttribute("aria-describedby");
    await expect(input).not.toHaveAttribute("aria-invalid");

    // Keyboard: Tab from the previous element reaches the input
    canvas.getByTestId("before-field").focus();
    await userEvent.tab();
    await expect(input).toHaveFocus();

    await userEvent.upload(input, makeFile("relatorio.json", 2048));
    await expect(args.onChange).toHaveBeenCalled();
    const [files] = args.onChange.mock.calls.at(-1);
    await expect(files.map((f) => f.name)).toEqual(["relatorio.json"]);

    const list = canvas.getByRole("list", { name: common.selectedFilesLabel });
    await expect(within(list).getByRole("listitem")).toHaveTextContent("relatorio.json (2.0 KB)");
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent("1 ficheiro escolhido: relatorio.json")
    );
  },
};

/** Hint linked with aria-describedby. */
export const ComAjuda = {
  name: "Com texto de ajuda",
  args: {
    ...common,
    accept: ".json,application/json",
    hint: "Ficheiros JSON exportados pela extensão AccessMonitor, até 15 MB cada.",
  },
  play: async ({ canvasElement }) => {
    const input = inputOf(canvasElement);
    await expect(input).toHaveAttribute("accept", ".json,application/json");
    await expect(input).toHaveAccessibleDescription(
      "Ficheiros JSON exportados pela extensão AccessMonitor, até 15 MB cada."
    );
  },
};

/** Several files at once. */
export const Multiplos = {
  name: "Vários ficheiros",
  args: {
    ...common,
    multiple: true,
    accept: ".json,application/json",
    hint: "Pode escolher vários ficheiros.",
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = inputOf(canvasElement);
    await expect(input).toHaveAttribute("multiple");
    await userEvent.upload(input, [
      makeFile("pagina-inicial.json", 1536),
      makeFile("contactos.json", 3 * 1024 * 1024),
    ]);
    const [files] = args.onChange.mock.calls.at(-1);
    await expect(files).toHaveLength(2);
    const items = within(canvas.getByRole("list")).getAllByRole("listitem");
    await expect(items.map((li) => li.textContent)).toEqual([
      "pagina-inicial.json (1.5 KB)",
      "contactos.json (3.0 MB)",
    ]);
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent(
        "2 ficheiros escolhidos: pagina-inicial.json, contactos.json"
      )
    );
  },
};

/** Required: native `required`, visual mark hidden from screen readers. */
export const Obrigatorio = {
  name: "Obrigatório",
  args: { ...common, required: true },
  play: async ({ canvasElement }) => {
    const input = inputOf(canvasElement);
    await expect(input).toBeRequired();
    await expect(input).toHaveAccessibleName(common.label);
  },
};

/** Error message: aria-invalid, linked after the hint. */
export const ComErro = {
  name: "Com erro",
  args: {
    ...common,
    required: true,
    hint: "Ficheiros JSON, até 15 MB cada.",
    error: "Escolha pelo menos um relatório.",
  },
  play: async ({ canvasElement }) => {
    const input = inputOf(canvasElement);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription(
      "Ficheiros JSON, até 15 MB cada. Escolha pelo menos um relatório."
    );
    const ids = input.getAttribute("aria-describedby").split(" ");
    await expect(ids).toHaveLength(2);
    ids.forEach((describedId) => expect(canvasElement.ownerDocument.getElementById(describedId)).not.toBeNull());
  },
};

/**
 * AMS use case: JSON reports of the extension, several files, 15 MB each.
 * The app validates in onChange and passes `error` and the controlled `files`.
 */
export const ValidacaoNaAplicacao = {
  name: "Validação na aplicação (15 MB)",
  args: {
    ...common,
    multiple: true,
    accept: ".json,application/json",
    hint: "Ficheiros JSON, até 15 MB cada.",
  },
  render: function Render(args) {
    const [files, setFiles] = useState([]);
    const [error, setError] = useState("");
    return (
      <FileInput
        {...args}
        files={files}
        error={error}
        onChange={(chosen, event) => {
          args.onChange(chosen, event);
          const tooBig = chosen.filter((f) => f.size > MAX_SIZE);
          if (tooBig.length > 0) {
            setFiles([]);
            setError(`Ficheiro acima de 15 MB: ${tooBig.map((f) => f.name).join(", ")}.`);
          } else {
            setFiles(chosen);
            setError("");
          }
        }}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = inputOf(canvasElement);

    await userEvent.upload(input, [makeFile("grande.json", 16 * 1024 * 1024)]);
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    await expect(input).toHaveAccessibleDescription(
      "Ficheiros JSON, até 15 MB cada. Ficheiro acima de 15 MB: grande.json."
    );
    // The rejected file is never announced as chosen
    await expect(canvas.getByRole("status").textContent).toBe("");
    // Controlled empty list: no file list and the native input is cleared
    await expect(canvas.queryByRole("list")).toBeNull();
    await expect(input.files).toHaveLength(0);

    await userEvent.upload(input, [makeFile("valido.json", 1024)]);
    await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid"));
    await expect(input).toHaveAccessibleDescription("Ficheiros JSON, até 15 MB cada.");
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent("1 ficheiro escolhido: valido.json")
    );
    await expect(within(canvas.getByRole("list")).getByRole("listitem")).toHaveTextContent("valido.json");
  },
};

/** Disabled: out of the Tab order. */
export const Desativado = {
  args: { ...common, disabled: true, hint: "Disponível depois de escolher o sítio web." },
  decorators: [withPreviousButton],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = inputOf(canvasElement);
    await expect(input).toBeDisabled();
    canvas.getByTestId("before-field").focus();
    await userEvent.tab();
    await expect(input).not.toHaveFocus();
  },
};

/** Long file names wrap instead of causing horizontal scrolling (WCAG 1.4.10). */
export const NomesLongos = {
  name: "Nomes longos",
  args: {
    ...common,
    multiple: true,
    files: [
      makeFile(
        "relatorio-accessmonitor-https-www.exemplo-de-um-dominio-muito-longo.gov.pt-servicos-categoria-pagina-2026-12-09.json",
        14.6 * 1024 * 1024
      ),
      makeFile("contactos.json", 820),
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 320 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const items = within(canvas.getByRole("list")).getAllByRole("listitem");
    await expect(items).toHaveLength(2);
    await expect(items[0]).toHaveTextContent("(15 MB)");
    await expect(items[1]).toHaveTextContent("contactos.json (820 B)");
  },
};

/** Dark theme on the ARTE dark surface. */
export const TemaEscuro = {
  name: "Tema escuro",
  args: {
    ...common,
    darkTheme: "dark",
    multiple: true,
    required: true,
    hint: "Ficheiros JSON, até 15 MB cada.",
    error: "Escolha pelo menos um relatório.",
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
    const input = inputOf(canvasElement);
    await expect(input.closest(".file-input")).toHaveClass("dark");
    await userEvent.tab();
    await expect(input).toHaveFocus();
  },
};
