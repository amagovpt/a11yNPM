/**
 * Testes funcionais do botão mostrar/esconder palavra-passe do Input e retrocompatibilidade
 * (complementam Input.a11y.test.js). Corre com:
 *   CI=true npx react-scripts test --watchAll=false src/components/Atoms/Input
 *
 * Nota: o jsdom não converte Enter/Espaço num <button> em click nem faz submissão implícita
 * com Enter num campo. Por isso:
 *  - Enter/Espaço no botão são simulados com o click de detail 0 que o browser dispara;
 *  - a submissão implícita é verificada pelo "botão por omissão" do formulário (o primeiro
 *    botão de submissão em ordem do documento, HTML 4.10.21.2), que é o que o browser ativa.
 */
import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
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

// Falso positivo: root.render é do react-dom, não do Testing Library
// eslint-disable-next-line testing-library/no-unnecessary-act
const mount = (ui) => act(() => root.render(ui));
const field = () => container.querySelector("input");
const toggle = () => container.querySelector("button.show_pass");
const passProps = {
  id: "pass",
  label: "Palavra-passe",
  type: "password",
  showPassTextAria: "Mostrar palavra-passe",
  hidePassTextAria: "Esconder palavra-passe",
};

const pointerClick = (el, button = 0) => {
  const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button, detail: 1 });
  act(() => el.dispatchEvent(down));
  if (button === 0) {
    act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button, detail: 1 })));
  }
  return down;
};
const keyboardClick = (el) =>
  act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 0 })));

// Botão que o browser ativa na submissão implícita (Enter num campo de texto)
const defaultButton = (form) =>
  Array.from(form.elements).find(
    (el) => (el.tagName === "BUTTON" && el.type === "submit") || (el.tagName === "INPUT" && ["submit", "image"].includes(el.type))
  ) || null;

const typeInto = (el, value) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("Input password: submissão do formulário", () => {
  it("o botão de alternância não é o botão por omissão do formulário (Enter no campo submete pelo botão de submissão)", () => {
    mount(
      <form>
        <Input {...passProps} />
        <button type="submit">Entrar</button>
      </form>
    );
    const form = container.querySelector("form");
    expect(defaultButton(form).textContent).toBe("Entrar");
    expect(toggle().type).toBe("button");
  });

  it("num formulário só com o Input, não há botão por omissão (o toggle não é submit)", () => {
    mount(
      <form>
        <Input {...passProps} />
      </form>
    );
    expect(defaultButton(container.querySelector("form"))).toBeNull();
  });

  it("Enter no campo: requestSubmit submete o formulário uma vez e com o valor escrito", () => {
    const onSubmit = jest.fn((e) => e.preventDefault());
    mount(
      <form onSubmit={onSubmit}>
        <Input {...passProps} name="password" defaultValue="segredo123" />
        <button type="submit">Entrar</button>
      </form>
    );
    const form = container.querySelector("form");
    act(() => form.requestSubmit(defaultButton(form)));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(new FormData(form).get("password")).toBe("segredo123");
  });

  it("clique, Enter e Espaço no botão não submetem, mesmo sem outro botão no formulário", () => {
    const onSubmit = jest.fn((e) => e.preventDefault());
    mount(
      <form onSubmit={onSubmit}>
        <Input {...passProps} />
      </form>
    );
    pointerClick(toggle());
    keyboardClick(toggle()); // Enter
    keyboardClick(toggle()); // Espaço
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field().type).toBe("text");
  });
});

describe("Input password: valor e estado", () => {
  it("o valor escrito não se perde ao alternar várias vezes (não controlado)", () => {
    mount(<Input {...passProps} />);
    typeInto(field(), "abc 123!");
    pointerClick(toggle());
    expect(field().type).toBe("text");
    expect(field().value).toBe("abc 123!");
    keyboardClick(toggle());
    expect(field().type).toBe("password");
    expect(field().value).toBe("abc 123!");
  });

  it("o valor de um campo controlado mantém-se e onChange continua a funcionar depois de alternar", () => {
    const onChange = jest.fn();
    const Controlled = () => {
      const [value, setValue] = useState("inicial");
      return (
        <Input
          {...passProps}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setValue(e.target.value);
          }}
        />
      );
    };
    mount(<Controlled />);
    pointerClick(toggle());
    expect(field().value).toBe("inicial");
    typeInto(field(), "novo");
    expect(onChange).toHaveBeenLastCalledWith("novo");
    keyboardClick(toggle());
    expect(field().type).toBe("password");
    expect(field().value).toBe("novo");
  });

  it("o nome acessível volta a 'Mostrar' depois de dois cliques com rato", () => {
    mount(<Input {...passProps} />);
    pointerClick(toggle());
    expect(toggle().getAttribute("aria-label")).toBe("Esconder palavra-passe");
    pointerClick(toggle());
    expect(toggle().getAttribute("aria-label")).toBe("Mostrar palavra-passe");
    expect(field().type).toBe("password");
  });

  it("botão secundário do rato não impede o foco nem alterna", () => {
    mount(<Input {...passProps} />);
    const down = pointerClick(toggle(), 2);
    expect(down.defaultPrevented).toBe(false);
    expect(field().type).toBe("password");
  });

  it("depois de alternar com o rato, Enter (teclado) seguinte continua a deixar o foco no botão", () => {
    mount(<Input {...passProps} defaultValue="segredo" />);
    pointerClick(toggle());
    act(() => toggle().focus());
    keyboardClick(toggle());
    expect(document.activeElement).toBe(toggle());
    expect(field().type).toBe("password");
  });
});

describe("Input password: desativado", () => {
  it("botão com atributo disabled e clique não altera o tipo", () => {
    mount(<Input {...passProps} disabled defaultValue="x" />);
    expect(toggle().hasAttribute("disabled")).toBe(true);
    pointerClick(toggle());
    keyboardClick(toggle());
    expect(field().type).toBe("password");
  });

  it("reativar o campo reativa o botão", () => {
    mount(<Input {...passProps} disabled />);
    mount(<Input {...passProps} disabled={false} />);
    expect(toggle().disabled).toBe(false);
  });
});

describe("Input: ref e handlers", () => {
  it("ref de callback recebe o <input> (password e texto)", () => {
    const refs = [];
    mount(<Input {...passProps} ref={(n) => n && refs.push(n)} />);
    expect(refs[refs.length - 1]).toBe(field());
    mount(<Input id="t" label="T" type="text" ref={(n) => n && refs.push(n)} />);
    expect(refs[refs.length - 1].tagName).toBe("INPUT");
  });

  it("ref de objeto mantém-se no mesmo <input> depois de alternar o tipo", () => {
    const ref = React.createRef();
    mount(<Input {...passProps} ref={ref} />);
    const before = ref.current;
    pointerClick(toggle());
    expect(ref.current).toBe(before);
    expect(ref.current.type).toBe("text");
  });

  it("onFocus da app é chamado também quando o foco volta ao campo após o clique com rato", () => {
    const onFocus = jest.fn();
    mount(<Input {...passProps} onFocus={onFocus} />);
    pointerClick(toggle());
    expect(document.activeElement).toBe(field());
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("onFocus da app é chamado na reposição por teclado", () => {
    const onFocus = jest.fn();
    mount(<Input {...passProps} onFocus={onFocus} defaultValue="abc" />);
    act(() => toggle().focus());
    keyboardClick(toggle());
    act(() => field().focus());
    expect(onFocus).toHaveBeenCalledTimes(1);
  });
});

describe("Input: retrocompatibilidade", () => {
  it("campos não-password não têm botão e mantêm o tipo, onFocus e onMouseDown", () => {
    const onFocus = jest.fn();
    const onMouseDown = jest.fn();
    ["text", "email", "number", "search"].forEach((type) => {
      mount(<Input id="c" label="Campo" type={type} onFocus={onFocus} onMouseDown={onMouseDown} />);
      expect(container.querySelector("button")).toBeNull();
      expect(field().type).toBe(type);
      expect(container.querySelector("label").getAttribute("for")).toBe("c");
    });
    act(() => field().dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 })));
    act(() => field().focus());
    expect(onMouseDown).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("sem type continua a renderizar um campo sem botão", () => {
    mount(<Input id="c" label="Campo" />);
    expect(container.querySelector("button")).toBeNull();
    expect(field()).not.toBeNull();
  });

  it("props extra (name, autoComplete, required, placeholder, className do form-control) chegam ao <input> password", () => {
    mount(<Input {...passProps} name="pw" autoComplete="current-password" required placeholder="****" />);
    expect(field().name).toBe("pw");
    expect(field().getAttribute("autocomplete")).toBe("current-password");
    expect(field().required).toBe(true);
    expect(field().placeholder).toBe("****");
    expect(field().classList.contains("form-control")).toBe(true);
  });

  it("showPassTextAria/hidePassTextAria continuam a ser as props do nome do botão", () => {
    mount(<Input {...passProps} showPassTextAria="Show password" hidePassTextAria="Hide password" />);
    expect(toggle().getAttribute("aria-label")).toBe("Show password");
    keyboardClick(toggle());
    expect(toggle().getAttribute("aria-label")).toBe("Hide password");
  });

  it("o toggle continua a ter a classe show_pass e o markup Bootstrap (seletores das apps)", () => {
    mount(<Input {...passProps} />);
    expect(toggle().classList.contains("btn")).toBe(true);
    expect(container.querySelector(".ama.field .d-flex label + button.show_pass")).not.toBeNull();
  });
});
