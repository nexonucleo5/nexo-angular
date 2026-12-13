# Requirements Document

## Introduction

Esta spec implementa o Bloco D (D-1 a D-6, "10 detalhes de design", reel de jorgedaweb) da fonte `.kiro/specs/_fonte/specs-animacao-nexo-2026-12-09.md`. Os itens 2, 6, 8 e 9 do reel já estão cobertos pelas SPEC 10, 16, 8 e 21 e não são repetidos aqui.

Regra geral da fonte: animar só `transform` e `opacity` (exceção declarada: `filter: blur` em D-2 e `clip-path` em D-4, ambos pedidos pela própria fonte e restritos a elementos pequenos ou de uso único), nunca `width`, `height`, `top`, `left`. Respeitar `prefers-reduced-motion`. Verificar em desktop e em cerca de 390 px, nos temas claro e escuro.

Dependência: esta spec é implementada DEPOIS de `nexo-animacoes` (SPEC 2 a 21). Ela usa os tokens da SPEC 19 (durações 150/250/350 ms, easings padrão/elástico/saída suave, distâncias 4/8/16 px, `prefers-reduced-motion` e `.sem-animacoes` desligando tudo), a escala de duração da SPEC 13 e a regra de frequência da SPEC 17. Nenhum valor de duração, easing ou distância pode ficar solto.

### Divergências encontradas no código

Conferido em `C:\nexo-angular-31\nexo\src\app` (branch `31`, Angular 21, sem zone.js). O que a fonte cita e o que existe de fato:

| Lugar citado na fonte | Situação no código | Tratamento |
| --- | --- | --- |
| Publicado/despublicado | Existe em `catalogo.html` (linhas ~106 a 119) e `catalogo-desafios.html`: selo "No ar / Fora do ar" com ícone `ic-eye` e classe `ic-off`, mais botão Publicar/Despublicar | Aplicar D-1 e D-2 |
| Lido/não lido | NÃO EXISTE no frontend (nenhum estado lido/não lido) | NÃO APLICÁVEL. Não criar a funcionalidade |
| Favorito | NÃO EXISTE (nenhum favoritar/curtir) | NÃO APLICÁVEL. Equivalente mais próximo para D-2: o estado ligado/desligado de `app-config-switch` |
| Olho de mostrar senha | NÃO EXISTE como ícone: `login.html` (linhas 43 a 51 e 112 a 124) usa checkbox `togglePassword`; `trocar-senha.html` não tem alternância | NÃO APLICÁVEL ao ícone. Não trocar o checkbox por olho (seria mudança de produto) |
| Lista de notificações | NÃO EXISTE tela de notificações. Equivalente mais próximo: `alertas.html` (alertas críticos do diretor) | D-3 aplicado a Alertas |
| Imagens de conteúdo no Catálogo | NÃO EXISTEM: os cards de `catalogo.html` não têm `<img>` | NÃO APLICÁVEL para D-4 no Catálogo |
| Capa de matéria | NÃO EXISTE: `materias.html` usa ícone SVG (`app-icone`) em bloco colorido, sem imagem de rede (`materias.data.ts` não referencia arquivo de imagem) | NÃO APLICÁVEL para D-4. Ícones locais não entram (D-4 só vale para imagem real da rede) |
| Foto de perfil | Existe: `perfil.html` (`profile-main-image`), `foto-perfil.html` (`previa-img`), `menu-usuario.html`, avatares em listas e `chat.html` (`avatar-img`). Vêm do backend via `core/avatar.ts` | Aplicar D-4 |
| Anexos de imagem do chat | Existem: `chat.html` linha ~81 (`anexo-img`), carregados por `HttpClient` como blob (`urlsAnexo()`), com placeholder "Carregando imagem…" | Aplicar D-4 |
| Enviar atividade | NÃO EXISTE tela de envio de atividade pelo aluno (só o modelo `AtividadeAlunoDTO`) | NÃO APLICÁVEL. Equivalentes: `diario-conteudo` (registrar conteúdo), `avaliacoes` (criar avaliação) |
| Confirmar frequência | Existe: `diario-frequencia.html`, botão `salvarFrequencia()` | Aplicar D-1 |
| Salvar configurações | Sem confirmação visual: `settings-store.ts` persiste em silêncio, só o switch muda | D-1 só se a SPEC 18 criar o elemento de confirmação; esta spec não cria |
| Puxar para atualizar | NÃO EXISTE (nenhum código de pull-to-refresh) | D-3 não precisa tratar conflito. Registrar que o elástico não pode impedir um futuro gesto |
| Aba / filtro | Existem: `tab-btn` (`avaliacoes.html`, `cadastro.html`), `filtro-aba` (`materias.html`), filtros do Catálogo | Aplicar D-2 |
| Ícone do menu | Existe: `menu.html` linha 8 (`ic-{{ item.icone }}`) | Aplicar D-2 apenas no estado ativo/inativo; menu continua sem animação de entrada (D-6) |
| Listas de alunos/turmas | Existem em `diretor-dashboard`, `notas-engajamento`, `gestao-evasao`, `diario-frequencia` | Aplicar D-3 |
| Chat com lista virtual | `chat.html` usa `cdk-virtual-scroll-viewport` na lista de contatos; mensagens ficam em contêiner com `overflow-y: auto` (`chat.scss` linha 42) | D-3 não pode alterar o viewport virtual |

## Glossary

- **Nexo**: Aplicação Angular 21 (sem zone.js) de gestão escolar, em `C:\nexo-angular-31\nexo`.
- **Tokens_de_Animacao**: Variáveis CSS criadas pela SPEC 19 de `nexo-animacoes`, ao lado dos tokens de cor em `src/styles/nexo-tokens.scss`: durações 150/250/350 ms, easings padrão/elástico/saída suave e distâncias 4/8/16 px. Os nomes finais são os da implementação da SPEC 19.
- **Sem_Animacoes**: Estado em que `prefers-reduced-motion: reduce` está ativo ou o elemento raiz tem a classe `.sem-animacoes`. Nele toda animação desta spec fica desligada ou mínima.
- **Pulso_de_Confirmacao**: Animação única de escala 1 → 1,08 → 1 em cerca de 300 ms, aplicada ao elemento de confirmação.
- **Elemento_de_Confirmacao**: Elemento visível que informa sucesso: selo "No ar" após publicar, mensagem de sucesso (`role="status"`) em Catálogo, Contas, Diário de Conteúdo e Avaliações, e botão Salvar de Perfil e de Diário de Frequência após sucesso.
- **Troca_de_Icone**: Mudança de ícone ou de estado visual com crossfade, `filter: blur` e escala em 150 a 200 ms.
- **Elastico_de_Lista**: Comportamento de rolagem além do início ou do fim da lista com resistência e retorno elástico em até 350 ms.
- **Revelacao_de_Imagem**: Animação única de `clip-path` de 300 a 400 ms que revela uma imagem real recém-carregada da rede.
- **Placeholder_de_Imagem**: Espaço reservado com as mesmas dimensões da imagem (atributos `width`/`height` ou `aspect-ratio`) exibido antes do carregamento.
- **Resposta_Visivel**: Resultado da ação ou indicador de carregamento visível no lugar certo da tela.
- **Uso_Frequente**: Abrir ou fechar o menu, trocar de aba, abrir o chat, enviar mensagem e voltar para a lista.
- **Verificador_CDP**: Script Node que controla o Chrome sem interface via Chrome DevTools Protocol, com base em `C:\nexo-angular-31\nexo\scripts\` e `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\lib.mjs`.
- **Pasta_de_Evidencias**: `C:\Users\olafe\Documents\nexo-31-evidencias\detalhes-design\`.

## Requirements

### Requirement 1: Base compartilhada e dependência da SPEC 19

**User Story:** Como mantenedor do Nexo, quero que os detalhes de design usem os tokens de animação já existentes, para que nenhum valor de movimento fique solto.

#### Acceptance Criteria

1. THE Nexo SHALL consumir duração, easing e distância exclusivamente dos Tokens_de_Animacao nos estilos criados ou alterados por esta spec.
2. IF um Token_de_Animacao necessário não existir após a implementação da SPEC 19, THEN THE Nexo SHALL registrar a lacuna em `DOCUMENTACAO-PROJETO-APLICADO.md` e parar a tarefa afetada sem criar valor solto.
3. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL exibir o estado final de cada detalhe desta spec sem movimento.
4. THE Nexo SHALL animar nesta spec apenas `transform` e `opacity`, exceto `filter: blur` em Troca_de_Icone e `clip-path` em Revelacao_de_Imagem.
5. THE Nexo SHALL manter toda duração desta spec dentro da escala da SPEC 13 (micro-interações de 150 a 250 ms, transições de 300 a 400 ms, nada acima de 500 ms exceto skeleton e loading).

### Requirement 2: D-1 Pulsar para confirmar

**User Story:** Como usuário, quero que o sinal de "deu certo" pulse uma vez, para perceber a conclusão sem ler a tela inteira.

#### Acceptance Criteria

1. WHEN uma ação de salvar, publicar ou confirmar termina com sucesso, THE Nexo SHALL aplicar o Pulso_de_Confirmacao uma única vez ao Elemento_de_Confirmacao correspondente.
2. THE Pulso_de_Confirmacao SHALL durar de 280 a 320 ms, com escala máxima de 1,08 e retorno à escala 1, usando apenas `transform`.
3. THE Pulso_de_Confirmacao SHALL ocorrer sem repetição em loop.
4. WHEN a ação de publicar ou despublicar do Catálogo e do Catálogo de Desafios termina com sucesso, THE Nexo SHALL pulsar o selo "No ar" ou "Fora do ar" do item alterado.
5. WHEN o registro de conteúdo em Diário de Conteúdo, a criação de avaliação em Avaliações, a ação de Contas ou o cadastro termina com sucesso, THE Nexo SHALL pulsar a mensagem de sucesso exibida.
6. WHEN salvar o perfil ou salvar a frequência termina com sucesso, THE Nexo SHALL pulsar o botão ou o indicador de confirmação exibido.
7. IF a ação falhar, THEN THE Nexo SHALL exibir o erro sem executar o Pulso_de_Confirmacao.
8. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL exibir o Elemento_de_Confirmacao sem pulso.
9. WHEN duas confirmações ocorrem em menos de 300 ms, THE Nexo SHALL reiniciar o pulso a partir da escala atual sem acumular animações.

### Requirement 3: D-2 Ícone com desfoque

**User Story:** Como usuário, quero que a troca de ícone ou estado seja suave, para não ver salto nem piscada.

#### Acceptance Criteria

1. WHEN o estado publicado muda no Catálogo ou no Catálogo de Desafios, THE Nexo SHALL fazer a Troca_de_Icone do selo de status.
2. WHEN o usuário troca de aba (`tab-btn`) ou de filtro (`filtro-aba` e filtros do Catálogo), THE Nexo SHALL fazer a Troca_de_Icone nos ícones de estado do controle, quando houver ícone.
3. WHEN um `app-config-switch` muda de estado, THE Nexo SHALL fazer a transição visual do indicador do switch com os Tokens_de_Animacao.
4. WHEN o item ativo do menu muda, THE Nexo SHALL fazer a Troca_de_Icone entre o estado ativo e o inativo do ícone do item.
5. THE Troca_de_Icone SHALL durar de 150 a 200 ms, com crossfade de `opacity`, `filter: blur` de no máximo 4 px e `transform: scale` entre 0,9 e 1.
6. THE Troca_de_Icone SHALL manter o tamanho do elemento (sem deslocar o layout) e sem exibir os dois ícones inteiros ao mesmo tempo.
7. IF o estado mudar de novo durante a Troca_de_Icone, THEN THE Nexo SHALL partir do estado visual atual e ir para o novo estado sem enfileirar.
8. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL trocar o ícone instantaneamente.
9. THE Nexo SHALL registrar em "Divergências encontradas no código" que lido/não lido, favorito e olho de mostrar senha não existem e ficaram NÃO APLICÁVEL.

### Requirement 4: D-3 Elástico no fim das listas

**User Story:** Como usuário, quero sentir o fim da lista com um retorno elástico leve, para saber que cheguei ao limite.

#### Acceptance Criteria

1. WHERE o navegador oferece overscroll nativo (Chrome em Android), THE Nexo SHALL manter o comportamento nativo e controlar o encadeamento com `overscroll-behavior` nas listas com rolagem própria.
2. WHERE o Nexo implementa efeito próprio de Elastico_de_Lista, THE Nexo SHALL mover o conteúdo apenas com `transform`, com deslocamento máximo de 16 px e resistência crescente.
3. WHEN o usuário solta a rolagem além do início ou do fim, THE Nexo SHALL devolver o conteúdo à posição de repouso em até 350 ms com o easing elástico dos Tokens_de_Animacao.
4. THE Elastico_de_Lista SHALL manter a rolagem nativa funcionando, sem usar `preventDefault` em eventos de rolagem ou toque que bloqueiem o scroll.
5. THE Nexo SHALL manter o `cdk-virtual-scroll-viewport` da lista de contatos do chat sem `transform` aplicado ao viewport, preservando o cálculo de itens visíveis.
6. IF o efeito próprio conflitar com a lista virtual, com a rolagem nativa, ou reduzir o desempenho abaixo de 50 quadros por segundo em 390 px, THEN THE Nexo SHALL manter só o comportamento nativo na lista afetada e registrar o motivo em `DOCUMENTACAO-PROJETO-APLICADO.md`.
7. THE Nexo SHALL avaliar a aplicação em Catálogo, Meus Conteúdos, mensagens do chat, Alertas (equivalente de notificações) e listas de alunos e turmas.
8. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL desativar o efeito próprio e manter apenas a rolagem nativa sem retorno animado.
9. THE Nexo SHALL registrar que o gesto de puxar para atualizar não existe e que o Elastico_de_Lista não pode impedir um gesto futuro (sem `preventDefault` no início da rolagem).

### Requirement 5: D-4 Revelar imagem com máscara

**User Story:** Como usuário, quero que as imagens carregadas da rede apareçam com uma revelação suave, para a página não "saltar" quando a imagem chega.

#### Acceptance Criteria

1. WHEN uma imagem real carregada da rede termina de carregar pela primeira vez, THE Nexo SHALL executar a Revelacao_de_Imagem uma única vez, com `clip-path` animado de 300 a 400 ms.
2. THE Nexo SHALL aplicar a Revelacao_de_Imagem apenas a foto de perfil (`perfil.html`, `foto-perfil.html`, `menu-usuario.html`, avatares de listas e do chat) e a anexos de imagem do chat (`anexo-img`).
3. THE Nexo SHALL excluir da Revelacao_de_Imagem logotipos, ícones SVG, `avatar-padrao.svg`, imagens de `assets/` e ícones de matéria.
4. THE Nexo SHALL exibir um Placeholder_de_Imagem com as mesmas dimensões da imagem antes do carregamento, usando `width` e `height` ou `aspect-ratio`.
5. WHEN a imagem aparece, THE Nexo SHALL manter o deslocamento cumulativo de layout (CLS) causado pela imagem em 0,00.
6. WHEN a mesma imagem volta a ser exibida na mesma sessão a partir de cache já carregado, THE Nexo SHALL exibi-la sem repetir a revelação.
7. IF o carregamento da imagem falhar, THEN THE Nexo SHALL manter o Placeholder_de_Imagem ou o avatar padrão sem executar a revelação.
8. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL exibir a imagem imediatamente, sem `clip-path` animado.
9. THE Nexo SHALL registrar que imagens de conteúdo do Catálogo e capa de matéria não existem e ficaram NÃO APLICÁVEL.
10. WHERE listas longas renderizam muitos avatares, THE Nexo SHALL limitar a revelação às imagens que entram na área visível, sem custo de repintura nas demais.

### Requirement 6: D-5 Limite de 400 ms

**User Story:** Como usuário, quero ver o resultado ou um carregamento claro em até 400 ms após tocar, para nunca ficar sem saber se o toque funcionou.

#### Acceptance Criteria

1. WHEN o usuário toca em uma ação que depende de rede, THE Nexo SHALL exibir a Resposta_Visivel em até 400 ms.
2. THE Nexo SHALL exibir o indicador de carregamento no lugar da própria ação ou da área que será preenchida.
3. WHEN o resultado chega antes de 150 ms, THE Nexo SHALL omitir o indicador de carregamento, para não piscar.
4. WHEN o indicador de carregamento é exibido, THE Nexo SHALL mantê-lo visível por pelo menos 300 ms antes de removê-lo.
5. IF a requisição falhar, THEN THE Nexo SHALL substituir o carregamento por mensagem de erro com ação de tentar novamente.
6. THE Nexo SHALL cobrir publicar e despublicar no Catálogo, salvar do perfil, salvar da frequência, registrar conteúdo, abrir Materias, Meus Conteúdos, Alertas e carregar mais itens.
7. THE Verificador_CDP SHALL medir, com rede lenta simulada (`Network.emulateNetworkConditions`), o tempo entre o toque e o resultado ou o carregamento visível em cada fluxo do item 6.
8. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL manter o indicador de carregamento visível, usando versão estática.

### Requirement 7: D-6 Uso frequente abre na hora

**User Story:** Como usuário frequente, quero que as ações repetidas respondam sem esperar animação, para trabalhar rápido.

#### Acceptance Criteria

1. WHEN o usuário abre ou fecha o menu, troca de aba, abre o chat, envia uma mensagem ou volta para a lista, THE Nexo SHALL mostrar o resultado sem animação de entrada ou com fade de `opacity` de no máximo 100 ms.
2. THE Nexo SHALL manter no estado imediato o conteúdo de abas (`tab-btn`, `filtro-aba`), o painel do chat e as mensagens enviadas.
3. THE Nexo SHALL reservar as animações de maior destaque (Pulso_de_Confirmacao e Revelacao_de_Imagem) para momentos raros e de pico definidos na SPEC 18.
4. IF uma regra da SPEC 4, 9, 11 ou 15 aplicar animação de entrada a um item de Uso_Frequente, THEN THE Nexo SHALL prevalecer a regra desta spec e a duração SHALL ser no máximo 100 ms.
5. THE Nexo SHALL manter o feedback de pressão e o foco dos botões (SPEC 6) sem atraso, independentemente deste requisito.
6. WHILE Sem_Animacoes estiver ativo, THE Nexo SHALL exibir todo Uso_Frequente sem fade.

### Requirement 8: Verificação em dispositivos, temas e acessibilidade

**User Story:** Como mantenedor, quero evidências automáticas de cada detalhe, para provar que funciona em desktop, mobile, nos dois temas e com movimento reduzido.

#### Acceptance Criteria

1. THE Verificador_CDP SHALL executar cada verificação em desktop (1366 x 900) e em 390 px de largura.
2. THE Verificador_CDP SHALL executar cada verificação nos temas claro (`data-theme="light"`) e escuro (`data-theme="dark"`).
3. THE Verificador_CDP SHALL repetir cada verificação com `prefers-reduced-motion: reduce` emulado e confirmar a ausência de movimento.
4. THE Verificador_CDP SHALL gravar capturas e JSON de resultado na Pasta_de_Evidencias.
5. THE Verificador_CDP SHALL registrar o resultado por requisito como OK, FALHOU ou NÃO TESTADO.
6. THE Nexo SHALL manter todos os alvos interativos tocados nesta spec com pelo menos 44 x 44 px em 390 px (SPEC 8).
7. WHEN a verificação executa toques rápidos seguidos (3 toques em menos de 600 ms) em publicar, aba e switch, THE Nexo SHALL terminar no estado correto sem animação travada.

### Requirement 9: Qualidade, build e documentação

**User Story:** Como mantenedor, quero testes, build e documentação atualizados, para entregar cada grupo de mudanças com segurança.

#### Acceptance Criteria

1. WHEN cada grupo de tarefas D-1 a D-6 termina, THE Nexo SHALL passar em `npm run test:ci` e em `npm run build` em `C:\nexo-angular-31\nexo`.
2. THE Nexo SHALL documentar em `DOCUMENTACAO-PROJETO-APLICADO.md` cada detalhe implementado, os tokens usados, as divergências e as decisões D-3 a D-6.
3. WHEN cada grupo termina, THE Nexo SHALL receber um commit na branch `31` com mensagem `FEAT: descrição em português`.
4. THE Nexo SHALL manter o trabalho na branch `31` e nunca na `master`.
5. THE Nexo SHALL alterar apenas código de frontend de apresentação (templates, estilos, componentes e testes), sem alterar contratos de API, backend ou regras de negócio.
6. IF uma verificação falhar após duas correções, THEN THE Nexo SHALL registrar FALHOU com motivo e seguir para o próximo grupo.
