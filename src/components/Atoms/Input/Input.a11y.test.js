/**
 * ARTE-71: o erro do Input fica associado ao campo e é anunciado (WCAG 1.3.1, 3.3.1, 4.1.3).
 * Corre com o Jest do react-scripts e o axe-core já instalados no repo:
 *   CI=true npx react-scripts test --watchAll=false src/components/Atoms/Input
 */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import axe from "axe-core";
import { computeAccessibleDescription, computeAccessibleName } from "dom-accessibility-api";
import { Input } from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = (ui) => act(() => root.render(ui));
const field = () => container.querySelector("input");

const runAxe = async () => {
  const result = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    // Sem layout no jsdom: o contraste está medido nos comentários de styles.css.
    rules: { "color-contrast": { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
};

const recordAddedText = (node) => {
  const seen = [];
  const observer = new MutationObserver((records) =>
    records.forEach((r) => r.addedNodes.forEach((n) => n.textContent && seen.push(n.textContent)))
  );
  observer.observe(node, { childList: true, subtree: true, characterData: true });
  return {
    take: () => {
      observer.takeRecords().forEach((r) => r.addedNodes.forEach((n) => n.textContent && seen.push(n.textContent)));
      observer.disconnect();
      return seen;
    },
  };
};

describe("Input a11y: axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa)", () => {
  const cases = {
    predefinido: { id: "nome", label: "Nome", type: "text" },
    "sem id": { label: "Nome", type: "text" },
    "com erro": { id: "nome", label: "Nome", type: "text", error: "Indique o nome da equipa." },
    "tema escuro com erro": { id: "nome", label: "Nome", type: "text", darkTheme: "dark", error: "Erro." },
    "palavra-passe com erro": {
      id: "pass",
      label: "Palavra-passe",
      type: "password",
      showPassTextAria: "Mostrar palavra-passe",
      hidePassTextAria: "Esconder palavra-passe",
      error: "Palavra-passe fraca.",
    },
    upload: { id: "ficheiro", label: "Ficheiro", type: "file", upload: true, error: "Ficheiro inválido." },
  };
  Object.entries(cases).forEach(([name, props]) => {
    it(`${name}: sem violações`, async () => {
      render(<Input {...props} />);
      expect(await runAxe()).toEqual([]);
    });
  });
});

describe("Input a11y: erro associado ao campo (1.3.1, 3.3.1, 4.1.2)", () => {
  it("o label dá nome ao campo, também sem id (id gerado)", () => {
    render(<Input label="Nome da equipa" type="text" />);
    expect(field().id).not.toBe("");
    expect(computeAccessibleName(field())).toBe("Nome da equipa");
  });

  it("sem erro não há aria-invalid nem aria-describedby", () => {
    render(<Input id="nome" label="Nome" type="text" error="" />);
    expect(field().hasAttribute("aria-invalid")).toBe(false);
    expect(field().hasAttribute("aria-describedby")).toBe(false);
  });

  it("com erro: aria-invalid, aria-describedby para `${id}-error` e o erro como descrição", () => {
    render(<Input id="nome" label="Nome" type="text" error="Indique o nome da equipa." />);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(field().getAttribute("aria-describedby")).toBe("nome-error");
    expect(computeAccessibleDescription(field())).toBe("Indique o nome da equipa.");
  });

  it("junta o aria-describedby recebido, antes do erro", () => {
    render(
      <>
        <p id="regras">Entre 3 e 50 caracteres.</p>
        <Input id="nome" label="Nome" type="text" aria-describedby="regras" error="Demasiado curto." />
      </>
    );
    expect(field().getAttribute("aria-describedby")).toBe("regras nome-error");
    expect(computeAccessibleDescription(field())).toBe("Entre 3 e 50 caracteres. Demasiado curto.");
  });

  it("error={true} marca o campo inválido sem apontar para um nó vazio", () => {
    render(<Input id="nome" label="Nome" type="text" error />);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(field().hasAttribute("aria-describedby")).toBe(false);
  });

  it("mantém .invalid-feedback com o texto do erro, visível (compatibilidade com as apps)", () => {
    render(<Input id="nome" label="Nome" type="text" error="Erro." />);
    const feedback = container.querySelector(".invalid-feedback");
    expect(feedback.textContent).toBe("Erro.");
    expect(feedback.classList.contains("d-block")).toBe(true);
  });
});

describe("Input a11y: mensagem de erro anunciada (4.1.3)", () => {
  it("o contentor do erro existe antes do erro, com aria-live=polite", () => {
    render(<Input id="nome" label="Nome" type="text" />);
    const region = container.querySelector("#nome-error");
    expect(region).not.toBeNull();
    expect(region.getAttribute("aria-live")).toBe("polite");
  });

  it("um erro que aparece depois é inserido dentro da região viva já existente", () => {
    render(<Input id="nome" label="Nome" type="text" />);
    const region = container.querySelector("#nome-error");
    const seen = recordAddedText(region);
    render(<Input id="nome" label="Nome" type="text" error="Indique o nome da equipa." />);
    expect(container.querySelector("#nome-error")).toBe(region);
    expect(seen.take()).toEqual(["Indique o nome da equipa."]);
  });
});
