Um TextArea é um elemento de interface de utilizador utilizado para introduzir texto em áreas de texto de várias linhas numa página web ou aplicação. É frequentemente utilizado em formulários onde os utilizadores podem fornecer informações extensas, como comentários, descrições ou mensagens longas. O TextArea é representado por uma caixa de texto retangular que pode ser redimensionada vertical e horizontalmente para acomodar mais ou menos texto, conforme necessário.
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
