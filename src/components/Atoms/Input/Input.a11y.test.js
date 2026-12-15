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

describe("Input a11y: botão mostrar/esconder palavra-passe (4.1.2, 2.1.1, 1.1.1, 2.4.3)", () => {
  const passProps = {
    id: "pass",
    label: "Palavra-passe",
    type: "password",
    showPassTextAria: "Mostrar palavra-passe",
    hidePassTextAria: "Esconder palavra-passe",
  };
  const toggle = () => container.querySelector("button.show_pass");
  const icon = () => toggle().querySelector("i");
  const pointerClick = (el) => {
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, detail: 1 });
    act(() => el.dispatchEvent(down));
    act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, detail: 1 })));
    return down;
  };
  // Enter e Espaço num <button> disparam click com detail 0
  const keyboardClick = (el) =>
    act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0 })));
  const nextTick = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

  it('é um <button type="button"> com aria-controls para o campo e sem aria-pressed', () => {
    render(<Input {...passProps} />);
    expect(toggle().tagName).toBe("BUTTON");
    expect(toggle().getAttribute("type")).toBe("button");
    expect(toggle().getAttribute("aria-controls")).toBe("pass");
    expect(toggle().hasAttribute("aria-pressed")).toBe(false);
  });

  it("aria-controls aponta para o id gerado quando não há id", () => {
    const { id, ...noId } = passProps;
    render(<Input {...noId} />);
    expect(toggle().getAttribute("aria-controls")).toBe(field().id);
  });

  it("o nome acessível e o ícone alternam com o estado, ícones do mesmo estilo e escondidos", () => {
    render(<Input {...passProps} />);
    expect(computeAccessibleName(toggle())).toBe("Mostrar palavra-passe");
    expect(field().type).toBe("password");
    expect(icon().className).toContain("icon-AMA-Mostrar-Line");
    expect(icon().getAttribute("aria-hidden")).toBe("true");

    keyboardClick(toggle());
    expect(computeAccessibleName(toggle())).toBe("Esconder palavra-passe");
    expect(field().type).toBe("text");
    expect(icon().className).toContain("icon-AMA-Esconder-Line");
    expect(icon().getAttribute("aria-hidden")).toBe("true");

    keyboardClick(toggle());
    expect(field().type).toBe("password");
  });

  it("ativar o botão nunca submete o formulário", () => {
    const onSubmit = jest.fn((e) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Input {...passProps} />
        <button type="submit">Entrar</button>
      </form>
    );
    pointerClick(toggle());
    keyboardClick(toggle());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("com rato ou toque, o foco fica no campo e a seleção mantém-se", () => {
    render(<Input {...passProps} defaultValue="segredo123" />);
    act(() => field().focus());
    field().setSelectionRange(2, 5);
    const down = pointerClick(toggle());
    expect(down.defaultPrevented).toBe(true);
    expect(field().type).toBe("text");
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([2, 5]);
  });

  it("com teclado, o foco fica no botão e o cursor é reposto ao voltar ao campo", async () => {
    render(<Input {...passProps} defaultValue="segredo123" />);
    act(() => field().focus());
    field().setSelectionRange(4, 4);
    act(() => toggle().focus());
    keyboardClick(toggle());
    expect(document.activeElement).toBe(toggle());
    expect(field().type).toBe("text");

    // Simula um browser que seleciona tudo ao entrar no campo com Tab
    act(() => field().focus());
    field().setSelectionRange(0, field().value.length);
    await nextTick();
    expect([field().selectionStart, field().selectionEnd]).toEqual([4, 4]);
  });

  it("um clique dentro do campo não é sobreposto pela reposição do cursor", async () => {
    render(<Input {...passProps} defaultValue="segredo123" />);
    act(() => field().focus());
    field().setSelectionRange(4, 4);
    act(() => toggle().focus());
    keyboardClick(toggle());
    act(() => field().dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 })));
    act(() => field().focus());
    field().setSelectionRange(8, 8);
    await nextTick();
    expect([field().selectionStart, field().selectionEnd]).toEqual([8, 8]);
  });

  it("repassa ref, onFocus e onMouseDown recebidos", () => {
    const ref = React.createRef();
    const onFocus = jest.fn();
    const onMouseDown = jest.fn();
    render(<Input {...passProps} ref={ref} onFocus={onFocus} onMouseDown={onMouseDown} />);
    expect(ref.current).toBe(field());
    act(() => field().dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 })));
    act(() => field().focus());
    expect(onMouseDown).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("campo desativado desativa também o botão", () => {
    render(<Input {...passProps} disabled />);
    expect(toggle().disabled).toBe(true);
  });

  it("estado visível: sem violações axe", async () => {
    render(<Input {...passProps} />);
    keyboardClick(toggle());
    expect(await runAxe()).toEqual([]);
  });
});

describe("Input: aviso em desenvolvimento e limpeza do temporizador", () => {
  const passProps = {
    id: "pass",
    label: "Palavra-passe",
    type: "password",
    showPassTextAria: "Mostrar palavra-passe",
    hidePassTextAria: "Esconder palavra-passe",
  };
  let warn;
  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it.each([
    ["sem nenhum rótulo", { showPassTextAria: undefined, hidePassTextAria: undefined }],
    ["sem hidePassTextAria", { hidePassTextAria: undefined }],
    ["sem showPassTextAria", { showPassTextAria: "" }],
  ])("avisa quando falta o nome do botão (%s), sem inventar texto", (_, missing) => {
    render(<Input {...passProps} {...missing} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("showPassTextAria and hidePassTextAria");
    expect(warn.mock.calls[0][0]).toContain('"pass"');
    const button = container.querySelector("button.show_pass");
    // O nome é só o que a app passa (oculta: showPassTextAria); nenhum texto por omissão
    const given = "showPassTextAria" in missing ? missing.showPassTextAria : passProps.showPassTextAria;
    expect(computeAccessibleName(button)).toBe(given || "");
  });

  it("não avisa com os dois rótulos nem fora de type=password", () => {
    render(<Input {...passProps} />);
    render(<Input id="nome" label="Nome" type="text" />);
    expect(warn).not.toHaveBeenCalled();
  });

  it("não avisa em produção", () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      render(<Input id="pass" label="Palavra-passe" type="password" />);
    } finally {
      process.env.NODE_ENV = previous;
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it("desmontar com a reposição do cursor pendente cancela o setTimeout", () => {
    jest.useFakeTimers();
    try {
      render(<Input {...passProps} defaultValue="segredo123" />);
      const input = container.querySelector("input");
      const button = container.querySelector("button.show_pass");
      act(() => input.focus());
      input.setSelectionRange(4, 4);
      act(() => button.focus());
      act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0 })));
      act(() => input.focus());
      expect(jest.getTimerCount()).toBe(1);
      act(() => root.unmount());
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
      // o afterEach volta a desmontar: recria uma raiz vazia
      root = createRoot(container);
    }
  });
});
