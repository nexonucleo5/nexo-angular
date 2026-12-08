# Requirements Document

## Introduction

Esta spec cobre dois itens visuais do perfil Diretor do Nexo (código de referência: `C:\nexo-angular-31`, branch `31`, igual à develop):

- **SPEC-21**: levar o menu lateral do Diretor para as cores, o raio e a tipografia do menu do Professor.
- **SPEC-22**: garantir que o cabeçalho do Diretor, com a barra lateral aberta, mostre nome e cargo sem sobreposição, em larguras entre 900 e 1200 px.

As demais telas do Diretor não mudam. Nenhum link do menu muda de ordem ou destino.

## Divergências encontradas no código

Cada requisito foi conferido no código antes de ser escrito. Caminhos relativos a `C:\nexo-angular-31\nexo\src`.

1. **Hover roxo fixo: confirmado.** `app\menu-diretor\menu-diretor.scss` linha 23 usa `rgba(155, 47, 255, 0.08)` no fundo e `#9b2fff` no ícone. O Professor usa `color-mix(in srgb, var(--nx-brand, #6D28D9) 10%, transparent)` e `var(--nx-brand)` no ícone (`app\menu-professor\menu-professor.scss` linhas 77 a 81).
2. **Raio 20 px: confirmado.** `menu-diretor.scss` linha 17. O Professor usa `var(--nx-radius-card, 14px)` (linha 53).
3. **Fonte 16 px: confirmado.** `menu-diretor.scss` linha 18. O Professor usa 17 px (linha 55). O ícone do Diretor tem 20 px e o do Professor 22 px (linha 21 contra linha 63).
4. **Exclusão do Diretor no escopo: confirmado, mas não é a causa.** `styles\nexo-tokens.scss` linhas 108 a 114 definem `$nx-escopo: ':where(.app-layout:not(:has(app-menu-diretor)))'` com o comentário "O Diretor fica de fora". Os tokens `--nx-brand` e `--nx-brand-deep` ficam em `:root` (linhas 6 a 25) e em `html[data-theme='dark']` (linhas 37 a 50), fora do escopo. Portanto o menu do Diretor já pode usá-los sem alterar o `$nx-escopo`. Remover a exclusão mudaria cards, formulários, botões, tipografia e animações de todas as telas do Diretor (linhas 120 a 282 do mesmo arquivo), o que está fora do escopo. A mudança fica restrita a `menu-diretor.scss`. O Admin usou a mesma abordagem, com regra própria para o menu (`nexo-tokens.scss` linhas 229 a 242).
5. **Item ativo do Diretor: já atende em parte.** `menu-diretor.scss` linha 26 já usa `var(--nx-brand-deep, #5B21B6)`. Faltam o estado `.active:hover` (Professor, linhas 97 a 99), a sombra baseada na marca (Professor, linha 87; Diretor, linha 28 usa `rgba(102, 65, 190, 0.25)` fixo) e `transition` de `color`.
6. **Cabeçalho com a barra aberta: parte já atendida pela F30.** `styles.scss` linhas 880 a 892 ("HEADER COM A BARRA ABERTA") já aplicam `min-width: 0; overflow: hidden` na coluna esquerda do cabeçalho, `flex-shrink: 0` no `app-menu-usuario` e escondem `.logo-header` com `.app-layout.menu-aberto` abaixo de 1200 px (`max-width: 1199.98px`). `app\menu-usuario\menu-usuario.scss` linhas 15 e 16 já aplicam `max-width: 220px` e reticências em `.user-name` e `.user-class`. As regras valem para todos os papéis, inclusive o Diretor, porque `app\app.html` linha 29 usa o mesmo `<header class="top-header">`.
7. **O que falta no SPEC-22:** não há verificação automatizada da ausência de sobreposição nem do comportamento da logo nas larguras 900, 1000, 1100 e 1200 px, com barra aberta e fechada. O título `h2` ("Portal do Diretor") só ganha reticências abaixo de 992 px (`styles.scss` linhas 321 a 339). Entre 992 e 1200 px ele depende do `overflow: hidden` da coluna. Isso só será corrigido se a medição apontar sobreposição ou corte.
8. **Efeito colateral conhecido:** `.btn-hamburguer:hover` em `styles.scss` linha 311 usa `rgba(155, 47, 255, 0.08)` fixo para todos os papéis. Fora do escopo do menu; registrado, sem alteração.

## Glossary

- **Menu_Diretor**: componente `app-menu-diretor`, em `nexo/src/app/menu-diretor/`.
- **Menu_Professor**: componente `app-menu-professor`, usado como referência visual.
- **Link_Menu**: elemento `.sidebar-link` do menu lateral.
- **Item_Ativo**: Link_Menu com a classe `active`.
- **Marca**: token `--nx-brand`. Vale #6D28D9 no tema claro e #A78BFA no escuro.
- **Marca_Profunda**: token `--nx-brand-deep`. Vale #5B21B6 no tema claro e #7C3AED no escuro.
- **Cabecalho**: elemento `header.top-header` do `app\app.html`.
- **Barra_Aberta**: estado em que `.app-layout` tem a classe `menu-aberto`.
- **Logo_Cabecalho**: elemento `.logo-header` dentro do Cabecalho.
- **Bloco_Usuario**: `app-menu-usuario` no Cabecalho, com `.user-name` (nome) e `.user-class` (cargo).
- **Verificador_Visual**: script Node que dirige o Chrome sem interface por CDP e mede estilos e retângulos.

## Requirements

### Requirement 1: Cores do menu

**User Story:** Como diretor, quero que o menu lateral use as mesmas cores do menu do professor, para que o sistema tenha uma identidade visual única.

#### Acceptance Criteria

1. WHEN o ponteiro estiver sobre um Link_Menu que não é o Item_Ativo, THE Menu_Diretor SHALL aplicar ao fundo a Marca a 10% de opacidade e ao ícone a cor da Marca.
2. THE Menu_Diretor SHALL pintar o fundo do Item_Ativo com a Marca_Profunda e o texto e o ícone com #FFFFFF.
3. WHEN o ponteiro estiver sobre o Item_Ativo, THE Menu_Diretor SHALL escurecer o fundo para a Marca_Profunda misturada a 15% de preto, como faz o Menu_Professor.
4. THE Menu_Diretor SHALL derivar a sombra do Item_Ativo da Marca_Profunda a 30% de opacidade.
5. WHILE o tema claro estiver ativo, THE Menu_Diretor SHALL exibir a Marca como #6D28D9 e a Marca_Profunda como #5B21B6.
6. WHILE o tema escuro estiver ativo, THE Menu_Diretor SHALL exibir a Marca como #A78BFA e a Marca_Profunda como #7C3AED.
7. THE Menu_Diretor SHALL usar apenas os tokens `--nx-brand` e `--nx-brand-deep` para as cores de destaque, sem o valor fixo #9b2fff nem `rgba(155, 47, 255, …)`.

### Requirement 2: Formato e tipografia do menu

**User Story:** Como diretor, quero que o menu tenha o mesmo formato e a mesma tipografia do menu do professor, para que a navegação pareça a mesma em todos os perfis.

#### Acceptance Criteria

1. THE Menu_Diretor SHALL aplicar a cada Link_Menu o raio de 14 px (`var(--nx-radius-card, 14px)`).
2. THE Menu_Diretor SHALL aplicar a cada Link_Menu fonte de 17 px e peso 600.
3. THE Menu_Diretor SHALL aplicar aos ícones dos Link_Menu o tamanho de 22 px.
4. THE Menu_Diretor SHALL manter o espaçamento interno de 18 px por 22 px e o espaço de 16 px entre ícone e texto em cada Link_Menu.
5. THE Menu_Diretor SHALL manter a mesma ordem, o mesmo texto e o mesmo destino de cada link que existia antes da mudança.

### Requirement 3: Escopo restrito ao menu

**User Story:** Como mantenedor, quero que a mudança fique restrita ao menu do diretor, para que as outras telas do diretor não mudem de aparência.

#### Acceptance Criteria

1. THE Sistema SHALL manter o `$nx-escopo` de `nexo-tokens.scss` sem a exclusão `:not(:has(app-menu-diretor))` alterada.
2. THE Sistema SHALL limitar as alterações visuais do SPEC-21 ao arquivo `menu-diretor.scss`.
3. WHEN as telas do Diretor forem comparadas antes e depois da mudança, THE Sistema SHALL apresentar os mesmos estilos computados em cards, botões e formulários dessas telas.
4. THE Sistema SHALL registrar em `DOCUMENTACAO-PROJETO-APLICADO.md` que o Diretor continua fora do escopo do redesign, exceto o menu.

### Requirement 4: Nome e cargo sem sobreposição

**User Story:** Como diretor, quero ver meu nome e cargo inteiros no cabeçalho com a barra aberta, para identificar a conta sem que nada fique por cima.

#### Acceptance Criteria

1. WHILE a Barra_Aberta estiver ativa e a largura da janela for 900, 1000, 1100 ou 1200 px, THE Cabecalho SHALL exibir `.user-name` e `.user-class` com o texto inteiro ou truncado com reticências.
2. WHILE a Barra_Aberta estiver ativa e a largura da janela for 900, 1000, 1100 ou 1200 px, THE Cabecalho SHALL manter os retângulos do botão de menu, do título, da Logo_Cabecalho visível e do Bloco_Usuario sem interseção entre si.
3. WHILE a Barra_Aberta estiver inativa e a largura da janela for 900, 1000, 1100 ou 1200 px, THE Cabecalho SHALL manter os mesmos retângulos sem interseção.
4. THE Cabecalho SHALL manter o Bloco_Usuario inteiro dentro da largura da janela, sem rolagem horizontal da página.

### Requirement 5: Logo do cabeçalho

**User Story:** Como diretor, quero que a logo do cabeçalho saia quando faltar espaço, para que ela não cubra o texto.

#### Acceptance Criteria

1. WHILE a Barra_Aberta estiver ativa e a largura da janela estiver entre 900 e 1199 px, THE Cabecalho SHALL ocultar a Logo_Cabecalho.
2. WHILE a Barra_Aberta estiver ativa e a largura da janela for 1200 px, THE Cabecalho SHALL exibir a Logo_Cabecalho.
3. WHEN o usuário fechar a barra lateral, THE Cabecalho SHALL exibir novamente a Logo_Cabecalho em larguras de 900 px ou mais.
4. IF a medição do Verificador_Visual apontar corte ou interseção nas larguras 900, 1000, 1100 ou 1200 px, THEN THE Cabecalho SHALL receber uma correção em CSS que elimine o problema sem alterar os outros papéis.

### Requirement 6: Evidência automatizada

**User Story:** Como mantenedor, quero evidência automatizada das mudanças, para confirmar o resultado sem depender só de inspeção manual.

#### Acceptance Criteria

1. THE Verificador_Visual SHALL usar o Chrome em `C:\Program Files\Google\Chrome\Application\chrome.exe` sem interface, controlado por CDP via WebSocket nativo do Node, sem instalar pacotes.
2. THE Verificador_Visual SHALL medir as cores computadas de fundo e de ícone do Link_Menu em hover e do Item_Ativo no Menu_Diretor e no Menu_Professor, nos temas claro e escuro, e SHALL falhar se algum par divergir.
3. THE Verificador_Visual SHALL medir o raio, o tamanho da fonte e o tamanho do ícone do Link_Menu nos dois menus e SHALL falhar se algum valor divergir.
4. THE Verificador_Visual SHALL calcular a interseção dos retângulos do Cabecalho nas larguras 900, 1000, 1100 e 1200 px, com a barra aberta e fechada, e SHALL falhar se houver sobreposição.
5. THE Verificador_Visual SHALL salvar capturas de tela em `C:\Users\olafe\Documents\nexo-31-evidencias\`.
6. WHEN `npm run test:ci` e `npm run build` rodarem em `nexo/`, THE Sistema SHALL concluir ambos sem erro.

### Requirement 7: Histórico e documentação

**User Story:** Como mantenedor, quero o trabalho registrado no histórico e na documentação, para que a equipe acompanhe a mudança.

#### Acceptance Criteria

1. THE Sistema SHALL registrar as mudanças em um commit na branch `31` com mensagem no formato `PREFIXO: descrição em português`.
2. THE Sistema SHALL atualizar `DOCUMENTACAO-PROJETO-APLICADO.md` com as mudanças do SPEC-21 e do SPEC-22 e com as divergências encontradas.
3. THE Sistema SHALL listar como pendência humana apenas a conferência visual final dos prints.
