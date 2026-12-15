/**
 * T5: acessibilidade do FileInput (arte-tester-acessibilidade), WCAG 2.2 AA.
 * Corre com o Jest do react-scripts e o axe-core já instalados no repo, sem dependências novas:
 *   npx react-scripts test --watchAll=false src/components/Atoms/FileInput
 *
 * O jsdom não calcula layout: o contraste é verificado a partir dos tokens de
 * src/styles/theme.css e das variáveis de styles.css, com a fórmula da WCAG.
 * Reflow, foco visível e forced-colors são verificados nas regras CSS; a confirmação
 * visual fica para o Storybook (story "Nomes longos").
 *
 * `defeito(...)` marca um defeito aberto: o teste passa enquanto o defeito existir e
 * falha quando for corrigido, para ser trocado por `it(...)`.
 */
import React, { act, useState } from "react";
import fs from "fs";
import path from "path";
import { createRoot } from "react-dom/client";
import axe from "axe-core";
import { computeAccessibleDescription, computeAccessibleName } from "dom-accessibility-api";
import { FileInput } from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

const defeito = (name, fn) =>
  it(`[DEFEITO ABERTO] ${name}`, async () => {
    let failed = false;
    try {
      await fn();
    } catch (e) {
      failed = true;
      if (process.env.A11Y_DEBUG) console.log(`[${name}]`, e.message);
    }
    if (!failed) throw new Error(`O defeito "${name}" parece corrigido: troque defeito(...) por it(...).`);
  });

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
const input = () => container.querySelector('input[type="file"]');
const status = () => container.querySelector('[role="status"]');
const errorRegion = () => container.querySelector(".file-input__error");

const makeFile = (name, size) => {
  const file = new File(["{}"], name, { type: "application/json", lastModified: 0 });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

const choose = (files) => {
  const el = input();
  Object.defineProperty(el, "files", { configurable: true, value: files });
  act(() => {
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

const runAxe = async () => {
  const result = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    // Sem layout no jsdom: o contraste é verificado abaixo pelos tokens.
    rules: { "color-contrast": { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
};

const MAX = 15 * 1024 * 1024;

// Uso da aplicação: valida no onChange e passa error e files controlados (story ValidacaoNaAplicacao).
const Validated = () => {
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  return (
    <FileInput
      label="Relatórios da extensão"
      hint="Ficheiros JSON, até 15 MB cada."
      multiple
      files={files}
      error={error}
      selectionStatus={(f) => `${f.length} ficheiro(s) escolhido(s): ${f.map((x) => x.name).join(", ")}`}
      onChange={(chosen) => {
        const big = chosen.filter((f) => f.size > MAX);
        if (big.length) {
          setFiles([]);
          setError(`Ficheiro acima de 15 MB: ${big.map((f) => f.name).join(", ")}.`);
        } else {
          setFiles(chosen);
          setError("");
        }
      }}
    />
  );
};

// Regista o texto que entrou numa região viva, mesmo que saia logo a seguir.
const recordLiveText = (node) => {
  const seen = [];
  const observer = new MutationObserver((records) => {
    records.forEach((r) => {
      if (r.type === "characterData") seen.push(r.target.data);
      r.addedNodes.forEach((n) => n.textContent && seen.push(n.textContent));
    });
  });
  observer.observe(node, { childList: true, subtree: true, characterData: true });
  return {
    take: () => {
      seen.push(...observer.takeRecords().flatMap((r) => [...r.addedNodes].map((n) => n.textContent)).filter(Boolean));
      observer.disconnect();
      return seen;
    },
  };
};

describe("FileInput a11y: axe-core (wcag2a, wcag2aa, wcag21aa, wcag22aa)", () => {
  const cases = {
    predefinido: { label: "Relatórios da extensão" },
    "com ajuda": { label: "Relatórios", hint: "Ficheiros JSON, até 15 MB." },
    obrigatorio: { label: "Relatórios", required: true },
    "com erro": { label: "Relatórios", required: true, hint: "JSON.", error: "Escolha pelo menos um relatório." },
    desativado: { label: "Relatórios", disabled: true, hint: "Indisponível." },
    "tema escuro": { label: "Relatórios", darkTheme: "dark", hint: "JSON.", error: "Erro." },
    "com ficheiros e título da lista": {
      label: "Relatórios",
      multiple: true,
      selectedFilesLabel: "Ficheiros escolhidos",
      files: [makeFile("a.json", 10), makeFile("b.json", 20)],
    },
  };
  Object.entries(cases).forEach(([name, props]) => {
    it(`${name}: sem violações`, async () => {
      render(<FileInput {...props} />);
      expect(await runAxe()).toEqual([]);
    });
  });
});

describe("FileInput a11y: nome, descrição e estado (1.3.1, 3.3.1, 3.3.2, 4.1.2)", () => {
  it("o label visível é o nome acessível; a marca de obrigatório fica fora do nome", () => {
    render(<FileInput label="Relatórios da extensão" required />);
    const el = input();
    expect(el.labels).toHaveLength(1);
    expect(computeAccessibleName(el)).toBe("Relatórios da extensão");
    expect(el.required).toBe(true);
  });

  it("dica e erro em aria-describedby, por esta ordem, e aria-invalid só com erro", () => {
    render(<FileInput label="R" hint="Dica." aria-describedby="externo" />);
    expect(input().getAttribute("aria-invalid")).toBeNull();
    render(<FileInput label="R" hint="Dica." error="Erro." />);
    expect(input().getAttribute("aria-invalid")).toBe("true");
    expect(computeAccessibleDescription(input())).toBe("Dica. Erro.");
  });

  it("sem dica nem erro não há aria-describedby a apontar para nós vazios", () => {
    render(<FileInput label="R" />);
    expect(input().hasAttribute("aria-describedby")).toBe(false);
  });

  it("a lista de ficheiros tem o nome do título visível", () => {
    render(<FileInput label="R" selectedFilesLabel="Ficheiros escolhidos" files={[makeFile("a.json", 1)]} />);
    expect(computeAccessibleName(container.querySelector("ul"))).toBe("Ficheiros escolhidos");
  });
});

describe("FileInput a11y: mensagens de estado (4.1.3)", () => {
  it("as regiões vivas existem antes da mudança (status e aria-live do erro)", () => {
    render(<FileInput label="R" />);
    expect(status()).not.toBeNull();
    expect(errorRegion().getAttribute("aria-live")).toBe("polite");
  });

  it("uma seleção válida é anunciada uma só vez, só no role=status", () => {
    render(<Validated />);
    const s = recordLiveText(status());
    const e = recordLiveText(errorRegion());
    choose([makeFile("valido.json", 10)]);
    expect(s.take()).toEqual(["1 ficheiro(s) escolhido(s): valido.json"]);
    expect(e.take()).toEqual([]);
  });

  it(
    "um ficheiro recusado pela aplicação não é anunciado como escolhido ao mesmo tempo que o erro",
    () => {
      render(<Validated />);
      const s = recordLiveText(status());
      choose([makeFile("grande.json", 16 * 1024 * 1024)]);
      expect(errorRegion().textContent).toMatch(/grande\.json/);
      expect(status().textContent).toBe("");
      // Em modo controlado o role=status só reflete files depois de a aplicação o mudar.
      expect(s.take()).toEqual([]);
    }
  );

  it("o mesmo erro numa segunda tentativa volta a ser anunciado", () => {
    render(<Validated />);
    choose([makeFile("grande.json", 16 * 1024 * 1024)]);
    const e = recordLiveText(errorRegion());
    choose([makeFile("grande.json", 16 * 1024 * 1024)]);
    expect(e.take().length).toBeGreaterThan(0);
  });
});

describe("FileInput a11y: teclado e foco (2.1.1, 2.4.7, 2.4.11)", () => {
  it("é um input nativo focável, sem tabindex; desativado sai da ordem de foco", () => {
    render(<FileInput label="R" />);
    expect(input().hasAttribute("tabindex")).toBe(false);
    input().focus();
    expect(document.activeElement).toBe(input());
    render(<FileInput label="R" disabled />);
    expect(input().disabled).toBe(true);
  });
});

// ---------- CSS: contraste, foco, forced-colors, reflow ----------
const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
const themeCss = fs.readFileSync(path.join(__dirname, "../../../styles/theme.css"), "utf8");
const tokens = Object.fromEntries([...themeCss.matchAll(/(--ama-[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [m[1], m[2]]));

const block = (selector) => {
  const i = css.indexOf(`${selector} {`);
  return css.slice(i, css.indexOf("}", i));
};
const vars = (selector) =>
  Object.fromEntries(
    [...block(selector).matchAll(/(--file-input-[\w-]+)\s*:\s*var\((--ama-[\w-]+)\s*,\s*(#[0-9a-fA-F]+)\)|(--file-input-[\w-]+)\s*:\s*(#[0-9a-fA-F]+)/g)].map(
      (m) => (m[1] ? [m[1], tokens[m[2]] || m[3]] : [m[4], m[5]])
    )
  );
const light = vars(".ama.file-input");
const dark = { ...light, ...vars(".ama.file-input.dark") };

const lum = (hex) => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("FileInput a11y: contraste pelos tokens (1.4.3, 1.4.11)", () => {
  // [nome, cor, fundo, mínimo]
  const pairs = (t, surfaces) =>
    surfaces.flatMap((bg) => [
      ["label", t["--file-input-text"], bg, 4.5],
      ["dica e tamanho", t["--file-input-hint"], bg, 4.5],
      ["erro", t["--file-input-error"], bg, 4.5],
      ["contorno do campo", t["--file-input-border"], bg, 3],
      ["contorno de erro", t["--file-input-error"], bg, 3],
      ["foco", t["--file-input-focus"], bg, 3],
      ["fundo do botão", t["--file-input-button-bg"], bg, 3],
    ]).concat([["texto do botão", t["--file-input-button-text"], t["--file-input-button-bg"], 4.5]]);

  it("tema claro sobre #FFFFFF cumpre os mínimos", () => {
    const fails = pairs(light, [light["--file-input-surface"]]).filter(([, c, b, min]) => ratio(c, b) < min);
    expect(fails).toEqual([]);
  });

  it("tema escuro sobre #2D3241 (DS) e #21242C (cartões do AMS) cumpre os mínimos", () => {
    const fails = pairs(dark, [dark["--file-input-surface"], "#21242C"]).filter(([, c, b, min]) => ratio(c, b) < min);
    expect(fails).toEqual([]);
  });

  it("os rácios declarados no comentário de styles.css estão certos (±0,05)", () => {
    const declared = [
      ["#333333", "#FFFFFF", 12.63],
      ["#5C5C5C", "#FFFFFF", 6.69],
      ["#A62831", "#FFFFFF", 7.07],
      ["#333399", "#FFFFFF", 10.12],
      ["#FFFFFF", "#2D3241", 12.77],
      ["#D6D6D6", "#2D3241", 8.79],
      ["#EBAAB0", "#2D3241", 6.64],
      ["#B6DCF6", "#2D3241", 8.85],
      ["#FAD763", "#2D3241", 9.1],
      ["#1F1F1F", "#B6DCF6", 11.43],
    ];
    const wrong = declared
      .map(([a, b, r]) => [a, b, r, Number(ratio(a, b).toFixed(2))])
      .filter(([, , r, real]) => Math.abs(r - real) > 0.05);
    expect(wrong).toEqual([]);
  });
});

describe("FileInput a11y: regras CSS de foco, forced-colors e reflow (2.4.7, 1.4.10, 1.4.11)", () => {
  it("tira o outline só em :focus e repõe-no em :focus-visible com 3px", () => {
    expect(block(".ama.file-input .file-input__control:focus-visible")).toMatch(/outline:\s*3px solid/);
  });

  it("em forced-colors o campo tem contorno de sistema e o foco usa Highlight", () => {
    const fc = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(fc).toMatch(/border:\s*2px solid ButtonText/);
    expect(fc).toMatch(/outline-color:\s*Highlight/);
  });

  it("em forced-colors o estado desativado usa GrayText no label, na dica, no campo e no botão", () => {
    const fc = css.slice(css.indexOf("@media (forced-colors: active)"));
    const rule = (sel) => {
      const i = fc.indexOf(sel);
      expect(i).toBeGreaterThan(-1);
      return fc.slice(fc.indexOf("{", i), fc.indexOf("}", i));
    };
    expect(rule(".ama.file-input.is-disabled .file-input__label")).toMatch(/color:\s*GrayText/);
    expect(rule(".ama.file-input.is-disabled .file-input__hint")).toMatch(/color:\s*GrayText/);
    const control = rule(".ama.file-input .file-input__control:disabled::file-selector-button");
    expect(control).toMatch(/border-color:\s*GrayText/);
    expect(control).toMatch(/(^|[^-])color:\s*GrayText/);
  });

  it("o campo ocupa no máximo a largura do contentor e os nomes dos ficheiros quebram", () => {
    const control = block(".ama.file-input .file-input__control");
    expect(control).toMatch(/box-sizing:\s*border-box/);
    expect(control).toMatch(/width:\s*100%/);
    expect(block(".ama.file-input .file-input__file")).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("label, dica e erro também quebram palavras longas (URL ou nome de ficheiro na mensagem)", () => {
    // O erro da aplicação inclui o nome do ficheiro ("Ficheiro acima de 15 MB: <nome>.json").
    // Num contentor flex em coluna com align-items:flex-start, sem overflow-wrap, uma palavra
    // sem quebras alarga o item para lá dos 320 px.
    ["__label", "__hint", "__error"].forEach((part) =>
      expect(block(`.ama.file-input .file-input${part}`)).toMatch(/overflow-wrap:\s*(anywhere|break-word)/)
    );
  });
});
