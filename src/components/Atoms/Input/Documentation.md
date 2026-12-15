Um input é um elemento fundamental das interfaces de utilizador que permite aos utilizadores introduzir dados ou interagir com uma aplicação. Em formulários online, por exemplo, os inputs são utilizados para recolher informações como texto, números, datas, seleções de opções, entre outros. Eles podem ser representados de diversas formas, como caixas de texto, botões de seleção, botões de rádio, menus suspensos, entre outros.
<br>
<br>

## Acessibilidade
- Elementos que aceitam input do utilizador precisam do atributo `name="..."` para descrever o que é pretendido.
<br>
<br>

## Props
<br>

#### label
O texto que o label irá ter

#### darkTheme
"light" ou "dark", depende do modo em que a página se encontra

#### type
Tipo de input (text, password, ...)

#### placeholder
Texto a ser colocado como placeholder

#### id
Id do campo, ligado ao label. Se faltar, é gerado. Também é o prefixo do id da mensagem de erro (`${id}-error`).

#### error
Mensagem de erro. Com texto, o campo fica com `aria-invalid="true"` e o erro é ligado ao campo por `aria-describedby`, juntando qualquer `aria-describedby` recebido. `error={true}` só marca o campo como inválido.

## Acessibilidade do erro
- O contentor do erro (`${id}-error`, com `aria-live="polite"`) está sempre presente, por isso um erro que aparece depois de submeter ou validar é anunciado sem mover o foco.
- A mensagem continua dentro de um `.invalid-feedback`, como antes.
- No tema escuro, o erro usa `#EBAAB0` (6.64:1 sobre `#2D3241`).

#### showPassTextAria / hidePassTextAria
Só com `type="password"`. Nome acessível do botão que mostra e esconde a palavra-passe: `showPassTextAria` enquanto está oculta, `hidePassTextAria` enquanto está visível. Não têm valor por omissão, por isso a app tem de os passar já traduzidos; se faltar algum, o componente emite um `console.warn` fora de produção, porque o botão ficaria sem nome acessível (por exemplo "Mostrar palavra-passe" e "Esconder palavra-passe").

#### ref, onFocus, onMouseDown
O `ref` chega ao `<input>`. `onFocus` e `onMouseDown` são chamados normalmente, também no campo de palavra-passe.

## Botão mostrar/esconder palavra-passe
Quando usar: em campos de palavra-passe onde a pessoa precisa de confirmar o que escreveu (login, criação ou mudança de palavra-passe). Quando não usar: em campos que não são palavras-passe; para esconder outros dados sensíveis, avaliar caso a caso.

```jsx
<Input
  id="password"
  type="password"
  label={t("login.password")}
  showPassTextAria={t("login.show_password")}
  hidePassTextAria={t("login.hide_password")}
/>
```

Acessibilidade:
- É um `<button type="button">`: ativá-lo nunca submete o formulário, e Enter dentro do campo continua a submeter.
- O nome alterna entre `showPassTextAria` e `hidePassTextAria` e diz o que o botão vai fazer. Não usa `aria-pressed`, que com um nome que muda seria anunciado de forma contraditória. `aria-controls` aponta para o id do campo.
- Ícone olho (`AMA-Mostrar-Line`) com a palavra-passe oculta e olho riscado (`AMA-Esconder-Line`) com ela visível, ambos em linha e com `aria-hidden`.
- Com rato ou toque, o foco fica no campo e a seleção ou posição do cursor mantém-se. Com teclado (Tab, Enter, Espaço), o foco fica no botão e o cursor volta à posição anterior quando se regressa ao campo.
- Foco visível em contorno de 3px que não altera o tamanho do botão: `#333399` no tema claro (10.12:1 sobre branco) e `#F9CE41` no tema escuro (8.47:1 sobre `#2D3241`). Área de toque de pelo menos 24x24 px (o botão tem 42px de altura).
- Se o campo estiver `disabled`, o botão também fica.
