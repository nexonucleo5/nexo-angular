# Requirements Document

## Introduction

Esta spec corresponde à SPEC 1 de `.kiro/specs/_fonte/specs-animacao-nexo-2026-12-09.md` ("Cor do menu do diretor (nova cor do sistema)"). Pedido do Gabriel após o teste de 09/12: o menu do Diretor ainda parece ter a cor do sistema antigo, enquanto Admin, Aluno e Professor já têm os roxos novos. O Diretor deve ficar igual aos outros perfis, em todas as telas dele.

Código de referência: `C:\nexo-angular-31` (branch `31`, Angular 21 sem zone.js). Caminhos relativos a `C:\nexo-angular-31\nexo\src`, salvo indicação. Esta spec não altera regras de negócio, rotas, ordem ou destino dos links do menu, nem o backend.

## Diagnóstico

Cada afirmação abaixo foi conferida no código e no `git log` da branch `31` (HEAD `29f2126`).

### Causa: correção parcial, não ambiente

1. **A spec anterior fez só parte do trabalho.** `nexo-diretor-visual` (commit `6aa71f2`) alinhou hover, item ativo, raio e fonte do menu do Diretor e deixou de fora, de propósito, a cor dos itens em repouso (requirements, item 4 das divergências). O `DOCUMENTACAO-PROJETO-APLICADO.md` registra isso nas linhas 283 e 287: o Diretor "segue fora do escopo do redesign, exceto o menu" e a cor em repouso "continua diferente (#6C757D no claro, contra #4B4566 no Professor)".
2. **A unificação dos menus manteve a exclusão.** O commit `4fefcd5` (08/12) trocou `app-menu-diretor` por um componente único `app-menu` (`app/menu/`), com a lista de itens por perfil em `app/menu/menu-itens.ts`. O `$nx-escopo` em `styles/nexo-tokens.scss` linha 114 passou a ser `:where(.app-layout:not(:has(app-menu[data-perfil='diretor'])))`, ou seja, ainda exclui só o Diretor.
3. **Mecanismo.** Em `app/menu/menu.scss`, o hover e o item ativo já usam `--nx-brand` e `--nx-brand-deep` (definidos em `:root` e em `html[data-theme='dark']`, fora do escopo). Os itens em repouso usam `var(--text-main)` (texto), `var(--text-muted)` (ícone), `var(--bg-card)` (fundo da barra) e `var(--border-color)` (bordas). Essas quatro variáveis são redefinidas para a paleta nova **somente dentro do `$nx-escopo`** (`nexo-tokens.scss` linhas 120 a 135). No Diretor elas mantêm os valores antigos de `styles.scss` linhas 2 a 26.
4. **O ambiente não explica o sintoma.** O bundle testado (`main-UZVWBXB3.js`, branch 31) contém a correção da spec anterior. O que o usuário vê (itens parados em cinza azulado, fundo cinza claro neutro, cabeçalho e cartões com a borda antiga) é exatamente o que o código ainda produz para o Diretor. A rodada 1 da branch 31 deu OK no desktop porque só mediu hover e item ativo.

### Diferenças de cor que o Diretor ainda tem (todas vêm da exclusão do `$nx-escopo`)

| Área | Elemento | Diretor (hoje) | Outros perfis |
| --- | --- | --- | --- |
| Menu lateral | Texto em repouso | `--text-main` #12284A claro, #E2E8F0 escuro | #1A1030 claro, #F4F1FF escuro |
| Menu lateral | Ícone em repouso | `--text-muted` #6C757D claro, #8892A4 escuro | #4B4566 claro, #C9C1E6 escuro |
| Menu lateral | Fundo e borda da barra, rodapé | `--bg-card` (escuro #161F30), `--border-color` #DDDDDF claro, #243048 escuro | #FFFFFF / #171128, #B2A8CC claro, #5A4A8F escuro |
| Menu lateral | Fonte | família padrão do sistema | Figtree (`--nx-font-text`) |
| Menu lateral | Anel de foco por teclado | contorno padrão do navegador | anel `0 0 0 3px` da marca a 35% |
| Cabeçalho | Fundo e linha inferior (`.top-header`) | `--bg-card` e `--border-color` antigos | paleta nova |
| Cabeçalho | Título "Portal do Diretor" (`h2`) | `--text-main` antigo, fonte padrão | #1A1030 / #F4F1FF, Bricolage Grotesque |
| Botão de 3 riscos | Hover (`styles.scss` linha 302) | `rgba(155, 47, 255, 0.08)` fixo | marca a 10% (`nexo-tokens.scss` linhas 214 a 217) |
| Botão de 3 riscos | Cor dos riscos no tema escuro | `--nx-brand-deep` #7C3AED | `--nx-brand` #A78BFA |
| Menu do usuário (`menu-usuario.scss`) | Painel, textos e divisor (`--bg-card`, `--text-main`, `--border-color`) | valores antigos | paleta nova |
| Menu do usuário | Foto e avatar (`.profile-image`, `.avatar-placeholder-circle`) | borda e avatar sem as regras do escopo | marca e marca profunda |
| Fundo das telas | `--bg-primary` / `--bg-body` (`.app-layout`, `.main-content`) | #F6F6F7 claro, #0D1117 escuro | #E9E6F1 claro, #0B0716 escuro |
| Cartões | `.card-custom`, `.content-card`, `.main-card`, `.metric-card`, `.stat-card`, `.quick-card`, `.student-row-card` | borda e sombra antigas, raio sem token | borda #B2A8CC, raio 14 px, sombra suave, hover que só eleva |
| Campos e botões | `.form-control`, `.form-select`, `.search-box`, `.btn-gradient`, `.gradient-btn`, `.form-check-input:checked` | foco e botão sem token da marca | anel e botão na marca profunda |
| Utilitários | `.purple-text`, `.orange-gradient`, `.icon-square`, `.icon-box`, `.progress-bar` | roxo `#9B2FFF`, laranja e barras antigas | marca, ciano e barra de acento |

### Cores fixas antigas no caminho do Diretor

Busca por `#9b2fff` e `rgba(155, 47, 255, …)` em `nexo/src` (arquivos acessíveis ao Diretor):

- Globais, `styles.scss`: linhas 302 (hover dos 3 riscos), 407 (`.purple-text`), 455 e 489 (foco de campos), 528 (borda de foto), 666 e 685 (foco e hover de filtros), 703 (hover de cartão).
- Cabeçalho, `app/app.scss` linha 96.
- Telas do Diretor: `diretor-dashboard.scss` 34, 76, 83; `gestao-evasao.scss` 23, 44, 67; `monitoramento-docente.scss` 21, 97; `relatorios-diretor.scss` 32, 51, 59 e `relatorios-diretor.ts` linha 101 (cor do gráfico, `rgba(155,47,255,0.55)`); `catalogo.scss` 73.
- Telas compartilhadas com o Diretor: `configuracoes/settings-base.scss` 43 e 104; `perfil/perfil.scss` 101; `foto-perfil/foto-perfil.scss` 49 e 79; `trocar-senha/trocar-senha.scss` 26 e 52; `botao-ouvir/botao-ouvir.scss` 16, 17, 20, 21; `sobre/sobre.scss` 27 e 37; `suporte/suporte.scss` 9, 38, 60 e 64.
- Fora do caminho do Diretor (não entram): `meus-conteudos.scss` (Professor), `notas-engajamento.scss` (Professor), `logs*.scss` e `login.scss` (usam o token certo ou o roxo escuro de marca do tema escuro), `disciplina-detalhe.scss` e `materias.scss` (Aluno).
- Os valores `#7C3AED`, `#8B5CF6`, `#6641BE` aparecem só como valor do token `--nx-brand-deep` escuro ou fora do caminho do Diretor.

### Decisão de escopo

**Opção escolhida: incluir o Diretor no escopo do redesign, removendo a exclusão do `$nx-escopo`** (`nexo-tokens.scss` linha 114 passa a `:where(.app-layout)`), e trocar as cores fixas antigas por tokens.

Alternativas avaliadas:

- **A. Só `menu.scss` com cores diretas por token, mantendo a exclusão.** Menor risco, mas deixa o cabeçalho, os 3 riscos, o menu do usuário, o fundo e todos os cartões com a paleta antiga. Não atende "o diretor tem que ficar igual aos outros" nem "conferir todas as telas do diretor", e repete o erro da spec anterior (correção parcial).
- **B. Duplicar as regras do escopo para o Diretor com um seletor próprio.** Mantém duas fontes de verdade e volta a divergir na próxima mudança de token.
- **C (escolhida). Uma só regra de escopo, sem exceção.** As variáveis `--bg-*`, `--text-*` e `--border-color` passam a valer para o Diretor, o que muda menu, cabeçalho e todas as telas de uma vez, e uma mudança futura de token vale para os quatro perfis. É a opção mais segura que cumpre o pedido, desde que o impacto seja medido tela a tela.

Impacto previsto nas telas do Diretor (dashboard, alertas, evasão, monitoramento, relatórios, inscrições, cadastros, catálogo, desafios, contas, admin-dashboard, configurações, perfil, mensagens): troca de paleta de fundo, borda e texto; raio 14 px e sombra nos cartões; fonte Figtree e Bricolage (a largura do texto muda um pouco); botões `.btn-gradient` com altura mínima 44 px; animação de entrada das colunas (`nx-rise`, `nx-pop`, `nx-draw`) acima de 768 px. O risco real é quebra de layout por largura de fonte e altura mínima. Mitigação: medição de rolagem horizontal e de interseção em cada tela, a 1366 px e 390 px, nos dois temas, com correção local no SCSS da tela e **sem reintroduzir a exclusão**.

## Glossary

- **Diretor**: perfil com `role === 'diretor'`, que usa o `app-menu` com `data-perfil="diretor"`.
- **Perfis_Referencia**: Professor, Admin e Aluno, já dentro do `$nx-escopo`.
- **Escopo_Redesign**: o seletor `$nx-escopo` de `styles/nexo-tokens.scss`, que redefine as variáveis antigas para a paleta nova e aplica as regras do redesign.
- **Menu_Lateral**: componente `app-menu` (`app/menu/`), com `.sidebar`, `.sidebar-link` e `.sidebar-footer`.
- **Link_Menu**: elemento `.sidebar-link`.
- **Item_Ativo**: Link_Menu com a classe `active`.
- **Repouso**: estado de um Link_Menu inativo sem hover e sem foco.
- **Cabecalho**: `header.top-header` de `app/app.html`, incluindo o botão `.btn-hamburguer` (3 riscos), o título `h2` e o `app-menu-usuario`.
- **Menu_Usuario**: componente `app-menu-usuario` (foto, nome, cargo e painel de opções).
- **Tela_Diretor**: cada rota acessível ao Diretor: `/diretor-dashboards`, `/alertas`, `/evasao`, `/monitoramento`, `/relatorios`, `/inscricoes`, `/cadastro`, `/catalogo`, `/catalogo/desafios`, `/desafios`, `/contas`, `/admin-dashboard`, `/configuracoes`, `/perfil`, `/mensagens`.
- **Cor_Antiga**: `#9b2fff`, `rgba(155, 47, 255, …)` (com ou sem espaços) e qualquer outro roxo fixo do sistema antigo no caminho do Diretor, como `rgba(102, 65, 190, …)`.
- **Marca**: token `--nx-brand`. Vale #6D28D9 no tema claro e #A78BFA no escuro.
- **Marca_Profunda**: token `--nx-brand-deep`. Vale #5B21B6 no tema claro e #7C3AED no escuro.
- **Verificador_Cor**: script Node `nexo/scripts/verificar-diretor-cor.mjs`, que dirige o Chrome sem interface por CDP e compara estilos computados.

## Requirements

### Requirement 1: Diretor dentro do escopo do redesign

**User Story:** Como diretor, quero que o sistema use a mesma paleta dos outros perfis, para que a identidade visual seja única.

#### Acceptance Criteria

1. THE Escopo_Redesign SHALL alcançar o `.app-layout` do Diretor, sem exclusão por perfil.
2. THE Sistema SHALL manter em `nexo-tokens.scss` um único seletor `$nx-escopo`, sem referência a `data-perfil='diretor'`.
3. WHILE o Diretor estiver autenticado, THE Sistema SHALL resolver `--bg-primary`, `--bg-body`, `--bg-card`, `--bg-input`, `--text-main`, `--text-muted`, `--text-soft` e `--border-color` para os mesmos valores computados que o Professor tem.
4. THE Sistema SHALL atualizar os comentários de `nexo-tokens.scss` que dizem que o Diretor fica fora do escopo (cabeçalho do bloco e comentários das seções mobile).
5. THE Sistema SHALL manter inalterados as rotas, a ordem, o texto e o destino de cada link do Menu_Lateral do Diretor.

### Requirement 2: Cores do Menu_Lateral

**User Story:** Como diretor, quero que o menu lateral tenha as mesmas cores do menu do professor, em repouso, hover e ativo, para não ver mais a cor do sistema antigo.

#### Acceptance Criteria

1. WHILE um Link_Menu estiver em Repouso, THE Menu_Lateral do Diretor SHALL exibir texto e ícone com as mesmas cores computadas do Menu_Lateral do Professor, nos dois temas.
2. WHEN o ponteiro estiver sobre um Link_Menu inativo, THE Menu_Lateral do Diretor SHALL aplicar fundo igual à Marca a 10% de opacidade e ícone na cor da Marca.
3. THE Menu_Lateral do Diretor SHALL pintar o fundo do Item_Ativo com a Marca_Profunda e o texto e o ícone com #FFFFFF.
4. WHEN o ponteiro estiver sobre o Item_Ativo, THE Menu_Lateral do Diretor SHALL escurecer o fundo para a Marca_Profunda misturada a 15% de preto.
5. THE Menu_Lateral do Diretor SHALL exibir fundo da barra, borda e rodapé com as mesmas cores computadas do Menu_Lateral do Professor.
6. WHEN um Link_Menu receber foco por teclado, THE Menu_Lateral do Diretor SHALL exibir o anel de foco da Marca, igual ao dos Perfis_Referencia.
7. THE Menu_Lateral SHALL derivar todas as cores de destaque dos tokens `--nx-brand` e `--nx-brand-deep`, sem Cor_Antiga em `app/menu/menu.scss`.

### Requirement 3: Cores do Cabecalho

**User Story:** Como diretor, quero que o cabeçalho, o botão de 3 riscos e o menu do usuário tenham as cores dos outros perfis, para que a tela toda siga a mesma paleta.

#### Acceptance Criteria

1. THE Cabecalho do Diretor SHALL exibir fundo, linha inferior e cor e família do título `h2` iguais aos do Professor, nos dois temas.
2. WHEN o ponteiro estiver sobre o `.btn-hamburguer` do Diretor, THE Cabecalho SHALL aplicar fundo igual à Marca a 10% de opacidade.
3. WHILE o tema escuro estiver ativo, THE Cabecalho do Diretor SHALL pintar os 3 riscos com a Marca (#A78BFA); WHILE o tema claro estiver ativo, THE Cabecalho do Diretor SHALL pintá-los com a Marca_Profunda (#5B21B6).
4. THE Menu_Usuario do Diretor SHALL exibir painel, textos, divisor, foto e avatar com as mesmas cores computadas do Menu_Usuario do Professor, nos dois temas.
5. THE Cabecalho SHALL manter, no Diretor, a ausência de sobreposição entre botão de menu, título, logo e Menu_Usuario nas larguras de 390, 900, 1000, 1100, 1200 e 1366 px, com a barra aberta e fechada.

### Requirement 4: Fundo e cartões das Telas_Diretor

**User Story:** Como diretor, quero que o fundo e os cartões das minhas telas tenham a paleta dos outros perfis, para que nenhuma tela pareça de outro sistema.

#### Acceptance Criteria

1. WHILE o Diretor estiver em uma Tela_Diretor, THE Sistema SHALL exibir o fundo da página (`.main-content`) com a mesma cor computada do Professor, nos dois temas.
2. THE Sistema SHALL exibir cada cartão (`.card-custom`, `.content-card`, `.main-card`, `.metric-card`, `.stat-card`, `.quick-card`, `.student-row-card`) das Telas_Diretor com a mesma cor de fundo, borda e raio computados que o mesmo tipo de cartão tem nos Perfis_Referencia.
3. THE Sistema SHALL exibir botões primários, campos de formulário, caixas de busca, barras de progresso e ícones de destaque das Telas_Diretor com as regras de cor do Escopo_Redesign.
4. WHERE uma Tela_Diretor definir cor própria de estado (verde de sucesso, vermelho de alerta, âmbar de atenção, azul informativo), THE Sistema SHALL preservar essa cor, porque ela comunica estado e não pertence à identidade roxa.

### Requirement 5: Sem Cor_Antiga no caminho do Diretor

**User Story:** Como mantenedor, quero que nenhuma cor fixa do sistema antigo reste no caminho do diretor, para que uma troca futura de token valha para todos os perfis.

#### Acceptance Criteria

1. THE Sistema SHALL substituir cada ocorrência de Cor_Antiga listada no Diagnóstico por `var(--nx-brand, #6D28D9)` ou `var(--nx-brand-deep, #5B21B6)`, conforme o papel do elemento (destaque, foco, hover ou fundo preenchido).
2. WHEN a Cor_Antiga estiver em um fundo translúcido, THE Sistema SHALL substituí-la por `color-mix(in srgb, var(--nx-brand, #6D28D9) <mesma opacidade>, transparent)`.
3. THE Sistema SHALL trocar a cor `rgba(155,47,255,0.55)` do gráfico em `relatorios-diretor.ts` por um valor lido do token `--nx-brand` em tempo de execução, com o tema vigente.
4. WHEN o tema mudar, THE gráfico de `relatorios-diretor` SHALL refletir a Marca do novo tema na próxima renderização.
5. WHEN uma busca por `#9b2fff` e por `rgba\(\s*155\s*,\s*47\s*,\s*255` for executada em `nexo/src`, THE busca SHALL retornar zero ocorrências.
6. THE Sistema SHALL preservar as cores de estado citadas no Requirement 4.4.

### Requirement 6: Telas do Diretor sem quebra de layout

**User Story:** Como diretor, quero que todas as minhas telas continuem legíveis e sem rolagem horizontal após a mudança, para trabalhar sem regressão.

#### Acceptance Criteria

1. WHEN o Verificador_Cor abrir cada Tela_Diretor a 1366 px e a 390 px, nos dois temas, THE Sistema SHALL manter `document.documentElement.scrollWidth` menor ou igual a `window.innerWidth`.
2. WHEN o Verificador_Cor abrir cada Tela_Diretor, THE Sistema SHALL exibir o título da tela e ao menos um cartão ou tabela com altura maior que zero.
3. WHEN o Verificador_Cor abrir cada Tela_Diretor, THE Sistema SHALL registrar zero erros de console do tipo `error`.
4. IF uma Tela_Diretor apresentar rolagem horizontal ou texto cortado por causa da troca de fonte ou da altura mínima de botões, THEN THE Sistema SHALL receber correção no SCSS dessa tela, sem restaurar a exclusão do Diretor no Escopo_Redesign.
5. WHILE a largura da janela for 390 px, THE Sistema SHALL manter, nas Telas_Diretor, alvos de toque de 44 px ou mais nos botões, links de menu e campos, como nos outros perfis.
6. THE Sistema SHALL carregar a página com a animação de entrada do Escopo_Redesign e SHALL respeitar `prefers-reduced-motion` e a opção "Animações da interface" desligada, como nos Perfis_Referencia.

### Requirement 7: Tema claro e escuro

**User Story:** Como diretor, quero que a paleta nova funcione nos dois temas, para que o contraste seja bom em qualquer preferência.

#### Acceptance Criteria

1. WHILE o tema claro estiver ativo, THE Sistema SHALL exibir a Marca como #6D28D9 e a Marca_Profunda como #5B21B6 nas Telas_Diretor.
2. WHILE o tema escuro estiver ativo, THE Sistema SHALL exibir a Marca como #A78BFA e a Marca_Profunda como #7C3AED nas Telas_Diretor.
3. THE Sistema SHALL manter razão de contraste de 4,5:1 ou mais entre o texto e o fundo do Link_Menu em Repouso e do Item_Ativo, nos dois temas.
4. WHEN o usuário alternar o tema pelo Menu_Usuario, THE Sistema SHALL aplicar a paleta do novo tema ao Menu_Lateral, ao Cabecalho e à tela atual sem recarregar a página.

### Requirement 8: Verificação automatizada

**User Story:** Como mantenedor, quero um verificador automático de cores computadas, para confirmar a igualdade entre perfis sem depender de inspeção manual.

#### Acceptance Criteria

1. THE Verificador_Cor SHALL usar o Chrome em `C:\Program Files\Google\Chrome\Application\chrome.exe` sem interface, controlado por CDP via WebSocket nativo do Node, sem instalar pacotes, tendo como base `nexo/scripts/verificar-diretor-visual.mjs`.
2. THE Verificador_Cor SHALL entrar com os usuários do seed `diretor`, `professor`, `admin` e `aluno`, pelo formulário de login real.
3. THE Verificador_Cor SHALL medir, em Repouso, hover e Item_Ativo, as cores computadas de fundo, texto e ícone do Link_Menu, e de fundo e borda da barra, para os quatro perfis, nos temas claro e escuro, em 1366 px e 390 px.
4. THE Verificador_Cor SHALL medir, para os quatro perfis, nos mesmos temas e larguras, as cores computadas de fundo, linha inferior e título do Cabecalho, dos 3 riscos (repouso e hover) e do painel do Menu_Usuario.
5. IF alguma cor computada do Diretor divergir da do Professor, do Admin ou do Aluno na mesma combinação de tema e largura, THEN THE Verificador_Cor SHALL registrar a falha com perfil, elemento, estado, tema e valores, e SHALL encerrar com código 1.
6. THE Verificador_Cor SHALL percorrer cada Tela_Diretor nos dois temas e nas duas larguras e SHALL aplicar os critérios 6.1 a 6.3.
7. THE Verificador_Cor SHALL comparar o fundo da página e os cartões de cada Tela_Diretor com os de uma tela equivalente do Professor ou do Admin, conforme o Requirement 4.
8. THE Verificador_Cor SHALL salvar capturas PNG em `C:\Users\olafe\Documents\nexo-31-evidencias\spec1-diretor-cor\`, nomeadas por perfil, tema, largura, estado e tela.
9. THE Verificador_Cor SHALL encerrar com código 0 apenas quando não houver falha, com código 2 se o Chrome estiver ausente e com código 3 se a página não carregar o Cabecalho em 15 s.

### Requirement 9: Testes, build e documentação

**User Story:** Como mantenedor, quero testes, build e documentação em dia, para que a mudança entre na branch sem regressão.

#### Acceptance Criteria

1. WHEN `npm run test:ci` rodar em `nexo/`, THE Sistema SHALL concluir sem falha.
2. WHEN `npm run build` rodar em `nexo/`, THE Sistema SHALL concluir sem erro, dentro dos orçamentos de `angular.json`.
3. THE Sistema SHALL atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`, substituindo as notas das linhas 283 e 287 (Diretor fora do escopo) pela decisão desta spec, com o diagnóstico, as telas conferidas e o resultado do Verificador_Cor.
4. THE Sistema SHALL registrar as mudanças em um commit na branch `31` com mensagem `FIX: descrição em português`.
5. THE Sistema SHALL listar como pendência humana apenas a conferência visual final das capturas.
