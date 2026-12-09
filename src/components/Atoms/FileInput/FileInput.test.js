/**
 * T5: comportamento do FileInput (arte-tester-funcional).
 * Corre com o Jest do react-scripts, já instalado no repo, sem dependências novas:
 *   npx react-scripts test --watchAll=false src/components/Atoms/FileInput
 * Sem @testing-library/react no DS, o render é feito com react-dom/client e act.
 */
import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { FileInput } from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

const render = (ui) => {
  act(() => {
    root.render(ui);
  });
};

const input = () => container.querySelector('input[type="file"]');

const choose = (files) => {
  const el = input();
  Object.defineProperty(el, "files", { configurable: true, value: files });
  act(() => {
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

const file = (name, size = 10) => new File(["x".repeat(size)], name, { type: "application/json" });

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("FileInput", () => {
  it("chama onChange(files, event) com um array de File e o evento nativo", () => {
    const onChange = jest.fn();
    render(<FileInput id="f" label="Relatório" onChange={onChange} />);
    const a = file("a.json");

    choose([a]);

    expect(onChange).toHaveBeenCalledTimes(1);
    const [files, event] = onChange.mock.calls[0];
    expect(Array.isArray(files)).toBe(true);
    expect(files).toEqual([a]);
    expect(event.target).toBe(input());
  });

  it("associa o label ao input e liga a dica e o erro por aria-describedby", () => {
    render(<FileInput id="f" label="Relatório" hint="Só .json" error="Ficheiro inválido" />);
    const el = input();
    expect(container.querySelector('label[for="f"]').textContent).toContain("Relatório");
    expect(el.getAttribute("aria-describedby")).toBe("f-hint f-error");
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById("f-error").textContent).toBe("Ficheiro inválido");
  });

  it("não controlado: mostra a lista dos ficheiros escolhidos e anuncia-os em role=status", () => {
    render(<FileInput id="f" label="Relatório" multiple />);
    choose([file("a.json"), file("b.json")]);

    const names = [...container.querySelectorAll(".file-input__file-name")].map((n) => n.textContent);
    expect(names).toEqual(["a.json", "b.json"]);
    expect(container.querySelector('[role="status"]').textContent).toBe("a.json, b.json");
  });

  it("multiple: passa o atributo ao input e entrega todos os ficheiros", () => {
    const onChange = jest.fn();
    render(<FileInput id="f" label="Relatório" multiple onChange={onChange} />);
    expect(input().multiple).toBe(true);
    choose([file("a.json"), file("b.json"), file("c.json")]);
    expect(onChange.mock.calls[0][0].map((f) => f.name)).toEqual(["a.json", "b.json", "c.json"]);
  });

  it("sem multiple, o input não aceita vários ficheiros", () => {
    render(<FileInput id="f" label="Relatório" />);
    expect(input().multiple).toBe(false);
  });

  it("disabled: o input fica desativado", () => {
    render(<FileInput id="f" label="Relatório" disabled />);
    expect(input().disabled).toBe(true);
    expect(container.firstChild.className).toContain("is-disabled");
  });

  it("required: o input é required e a marca visual fica escondida dos leitores de ecrã", () => {
    render(<FileInput id="f" label="Relatório" required />);
    expect(input().required).toBe(true);
    const mark = container.querySelector(".file-input__required");
    expect(mark.getAttribute("aria-hidden")).toBe("true");
  });

  it("controlado: mostra os ficheiros recebidos em files e não a seleção interna", () => {
    const onChange = jest.fn();
    const a = file("a.json");
    render(<FileInput id="f" label="Relatório" files={[a]} onChange={onChange} />);
    expect(container.querySelector(".file-input__file-name").textContent).toBe("a.json");

    // O pai não atualiza files: a lista continua a ser a do pai.
    choose([file("b.json")]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".file-input__file-name").textContent).toBe("a.json");
  });

  it("controlado: files=[] limpa o input nativo, a lista e o anúncio", () => {
    const Parent = () => {
      const [files, setFiles] = useState([]);
      return (
        <>
          <FileInput id="f" label="Relatório" files={files} onChange={(chosen) => setFiles(chosen)} />
          <button type="button" onClick={() => setFiles([])}>
            limpar
          </button>
        </>
      );
    };
    render(<Parent />);
    const el = input();
    choose([file("a.json")]);
    expect(container.querySelector(".file-input__file-name").textContent).toBe("a.json");
    expect(container.querySelector('[role="status"]').textContent).toBe("a.json");

    // jsdom só aceita "" em value de um input file; espia o setter para ver a limpeza.
    const setter = jest.fn();
    Object.defineProperty(el, "value", { configurable: true, get: () => "C:\\fakepath\\a.json", set: setter });

    act(() => {
      container.querySelector("button").click();
    });

    expect(setter).toHaveBeenCalledWith("");
    expect(container.querySelector(".file-input__file-name")).toBeNull();
    expect(container.querySelector('[role="status"]').textContent).toBe("");
  });

  it("encaminha a ref para o input nativo", () => {
    const ref = React.createRef();
    render(<FileInput id="f" label="Relatório" ref={ref} />);
    expect(ref.current).toBe(input());
  });
});
