# DOCUMENTAÇÃO — PROJETO APLICADO

## NEXO: Núcleo de Execução e Orientação Acadêmica

**Instituição:** UNISENAI  
**Autores:** Felipe Cascaes, Gabriel Zapelini, Lucas Machado, Henrique Pereira e Rodrigo de Mello  
**Orientador:** Felipe Moura  
**Local:** Tubarão — SC  
**Ano:** 2026  
**Versão documentada:** develop após a feature f29

> Este arquivo é a fonte editável e versionada da documentação apresentada em PDF/imagens. Toda alteração mesclada na `develop` deve atualizar a seção correspondente e o histórico ao final deste documento.

## 1. Objetivo do sistema

O Nexo é uma plataforma de gestão de aprendizagem para alunos do Ensino Fundamental e Médio. O sistema reúne conteúdos didáticos, desafios, acompanhamento acadêmico, diário de classe, avaliações, comunicação e gestão institucional. O objetivo é apoiar o aprendizado e permitir intervenções pedagógicas com base em dados reais de notas, frequência, acesso e engajamento.

## 2. Perfis e controle de acesso

O controle de acesso é aplicado no Angular e novamente no Spring Boot. O backend é a fonte de verdade.

| Perfil | Escopo principal |
|---|---|
| Aluno | Matérias da própria etapa, desafios, notas, progresso, ranking e mensagens |
| Professor | Turmas atribuídas, diário, avaliações, notas, publicação de conteúdo das próprias matérias, comunicação e mensagens |
| Diretor | Dashboard institucional, evasão, monitoramento docente, relatórios, inscrições, cadastros, catálogo e contas pedagógicas |
| Administrador | Contas, papéis privilegiados, catálogo e auditoria completa |

### 2.1 Limites administrativos

- O diretor pode administrar contas de alunos e professores.
- O diretor não pode redefinir senha, ativar ou desativar contas de diretor ou administrador.
- Somente o administrador altera papéis privilegiados e administra outras contas privilegiadas.
- Uma senha provisória gera uma sessão restrita. Até a troca, o backend aceita somente troca de senha, renovação, consulta da própria sessão e logout.
- Os logs ficam em `/logs` (a rota antiga `/auditoria` redireciona) e são só do administrador. O diretor recebe 403 em `/api/auditoria/**` e não vê o item no menu; nome e IP não saem do servidor para ele, porque o backend não os entrega a ninguém além do administrador.

## 3. Sistema do diretor

Telas do diretor com gráfico (`/diretor-dashboards`, `/monitoramento`, `/relatorios`) usam o componente `app-grafico` dentro de `@defer`: o Chart.js só baixa quando a tela abre (ver seção 10, f31). O menu lateral do diretor vem de `menu/menu-itens.ts`, a mesma lista tipada dos outros perfis.

### 3.1 Dashboard executivo

**Rota:** `/diretor-dashboards`  
**API consolidada:** `GET /api/diretor/dashboard`

O dashboard apresenta:

- total de alunos;
- percentual de alunos classificados com risco alto;
- engajamento médio;
- desempenho geral;
- desempenho e frequência por turma;
- alunos em risco de evasão;
- correções pendentes;
- baixa frequência;
- cadastros aguardando aprovação.

A f29 consolidou o carregamento do painel. Alunos, notas e frequência são carregados uma vez no backend e reutilizados no cálculo de desempenho e evasão. Antes, três chamadas paralelas repetiam as leituras institucionais e mantinham o painel bloqueado até todas terminarem.

### 3.2 Gestão de evasão

**Rota:** `/evasao`  
**APIs:**

- `GET /api/evasao/risco`
- `POST /api/evasao/alunos/{alunoId}/intervencoes`

A tela permite busca, filtro por turma e risco, exportação CSV, consulta detalhada e registro de intervenção pedagógica.

A classificação usa notas, frequência, engajamento e último acesso. Um aluno recém-cadastrado e sem histórico passa a receber a classificação **Sem dados**, em vez de nascer incorretamente como risco alto. A interface mostra “Sem dados” em vez de transformar ausência de frequência em 100%.

O sistema não fabrica número de matrícula. Como o Nexo não é o sistema acadêmico responsável pela matrícula institucional, esse campo foi removido do relatório de evasão.

### 3.3 Monitoramento docente

**Rota:** `/monitoramento`  
**API:** `GET /api/monitoramento/professores`

A tela apresenta disciplinas, turmas, correções, interações, tempo de resposta, avaliação e produtividade. Professores sem histórico suficiente aparecem como **Sem dados**. O cálculo visual de produtividade trata total zero e não gera mais `NaN%`.

O botão de conversa usa o ID da conta do professor, diferente do ID do cadastro docente. Docentes sem conta não podem receber chat e o botão explica o motivo.

### 3.4 Relatórios

**Rota:** `/relatorios`

- consulta de desempenho institucional;
- filtro pelos períodos que possuem nota;
- exportação PDF;
- exportação XLSX;
- médias calculadas apenas sobre alunos que possuem nota;
- frequência por turma calculada apenas sobre alunos que possuem chamada registrada.

### 3.5 Contas, inscrições, cadastros e catálogo

O menu do diretor agora expõe as rotas já autorizadas no backend:

- `/admin-dashboard`;
- `/contas`;
- `/catalogo`;
- `/inscricoes`;
- `/cadastro`.

A tela de contas percorre todas as páginas da API, eliminando o truncamento silencioso nos primeiros 100 registros. As ações sobre contas privilegiadas são ocultadas para o diretor e recusadas pelo servidor.

## 4. Autenticação e desempenho do login

### 4.1 Fluxo

1. O Angular envia uma única requisição para `POST /api/auth/login`.
2. O backend consulta o usuário e executa uma comparação BCrypt, inclusive para login inexistente.
3. O backend registra auditoria, emite o JWT e grava o hash do refresh token.
4. O refresh token é enviado em cookie `HttpOnly` e `SameSite=Strict`.
5. O access token fica somente em memória.
6. O Angular navega diretamente para o painel do papel autenticado.

### 4.2 Melhorias da f29

- Removido o atraso artificial de 120 ms após o login.
- O schema de novas instalações ganhou índice único em `lower(login)`, compatível com a busca sem diferença entre maiúsculas e minúsculas.
- Diretor, professor e administrador seguem diretamente para o painel correto, evitando carregar o componente agregador com painéis de outros papéis.
- O dashboard do diretor passou de várias chamadas com leituras repetidas para uma resposta consolidada.
- A comparação BCrypt foi mantida. Reduzir seu custo facilitaria ataques de força bruta e não deve ser feito sem benchmark no mesmo hardware da produção.

### 4.3 Medição recomendada em produção

Monitorar p50, p95 e p99 separando:

- tempo do `POST /api/auth/login`;
- espera por conexão Hikari;
- tempo do BCrypt;
- tempo da primeira navegação;
- tempo do `GET /api/diretor/dashboard`;
- primeiro acesso após o cold start e acessos em regime estável.

## 5. Segurança

### 5.1 Controles aplicados

- BCrypt para senhas;
- JWT curto e refresh token rotativo;
- refresh token armazenado no banco somente como SHA-256;
- revogação imediata no logout, redefinição de senha, desativação e troca de papel;
- bloqueio por conta e origem contra força bruta;
- detecção de reutilização de refresh token;
- CSP, CORS explícito, `nosniff` e política de referrer;
- autorização por papel e por recurso no backend;
- senha provisória restrita pelo backend;
- limite de 20 envios multipart de chat por usuário por minuto;
- frequência aceita somente alunos pertencentes à turma informada;
- anexos limitados em quantidade e tamanho;
- trilha de auditoria para login e alterações administrativas.

### 5.2 Implantação segura

O Docker Compose não contém segredo JWT, senha de banco ou conta privilegiada padrão. São obrigatórias:

- `POSTGRES_PASSWORD`;
- `NEXO_JWT_SECRET`, com ao menos 32 bytes;
- `NEXO_BOOTSTRAP_ADMIN_LOGIN`;
- `NEXO_BOOTSTRAP_ADMIN_PASSWORD`, com ao menos 12 caracteres.

A primeira conta é criada apenas se o banco estiver vazio e precisa trocar a senha no primeiro acesso. O seed com usuários `admin`, `diretor`, `professor` e `aluno` só pode rodar no H2 de desenvolvimento; se for habilitado contra PostgreSQL, a aplicação recusa iniciar.

## 6. Requisitos atualizados

### Requisitos funcionais

- **RF25:** o diretor deve consultar um dashboard institucional consolidado.
- **RF26:** o diretor deve identificar alunos sem histórico como “Sem dados”.
- **RF27:** o diretor deve registrar intervenções pedagógicas na gestão de evasão.
- **RF28:** o diretor deve administrar somente contas de alunos e professores.
- **RF29:** o administrador inicial deve ser criado por credenciais fornecidas no ambiente e trocar a senha no primeiro acesso.
- **RF30:** o professor deve criar, editar e tirar do ar conteúdo das matérias que leciona, e o conteúdo criado entra no ar imediatamente, sem aprovação de outro perfil.
- **RF31:** o diretor deve alterar as matérias de um professor já cadastrado, respeitando o limite de 3 matérias, sem precisar recadastrá-lo.
- **RF32:** o aluno deve ver o progresso em cada matéria da etapa dele e o progresso geral em `/meu-progresso`, com resumo no painel.
- **RF33:** o chat deve mostrar lista e conversa em telas separadas, com botão "Voltar", até 768 px de largura, sem mudar o layout acima disso.
- **RF34:** `/materias` e `/inscricoes` devem levar cada perfil à tela dele, sem componente intermediário, e perfil sem acesso é redirecionado.

### Requisitos não funcionais

- **RNF12:** a sessão com senha provisória deve ser restrita no servidor.
- **RNF13:** o painel do diretor não deve repetir leituras globais de notas e frequência na mesma abertura.
- **RNF14:** a implantação deve falhar quando os segredos obrigatórios não forem informados.
- **RNF15:** uploads multipart devem possuir limitação por usuário.
- **RNF16:** ausência de dados não pode ser apresentada como zero, 100% ou classificação de risco real.
- **RNF17:** todo ícone da interface vem do Sprite (`assets/icones/nexo-icons.svg`), pelo componente `Icone`; nenhuma classe `bi-*` nem a fonte `bootstrap-icons` no bundle.
- **RNF18:** o CSS inicial leva só o Bootstrap usado (`src/styles/bootstrap-enxuto.scss`), e Chart.js e ng2-charts ficam em um chunk próprio, baixado só pelas telas com gráfico.
- **RNF19:** os budgets do `angular.json` ficam no máximo 20% acima do tamanho medido, e o build de produção passa sem aviso de budget.

## 7. Testes e critérios de aceite

A f29 é validada por:

- testes de autorização do diretor contra contas administrativas;
- teste de bloqueio da API durante o uso de senha provisória;
- teste do contrato consolidado do dashboard;
- teste de aluno sem histórico;
- teste de registro de intervenção;
- suíte completa do backend;
- suíte de componentes/serviços Angular;
- compilação TypeScript;
- build de produção Angular.

## 8. Pontos de atenção para produção

A revisão da f29 não permite afirmar risco zero. Os itens abaixo exigem uma etapa posterior antes de uma implantação com dados reais em larga escala:

- **Alto — comunicação pedagógica:** conversas e dúvidas antigas não possuem responsável/turma persistidos em todos os registros. O diretor tem visão institucional, mas o escopo entre professores ainda precisa de migração de dados e testes de propriedade por objeto.
- **Alto — armazenamento de anexos:** a f29 limita a taxa de upload, porém os bytes ainda ficam no PostgreSQL. Produção deve usar quota cumulativa e armazenamento de objetos com política de retenção.
- **Médio — métricas docentes legadas:** alguns indicadores de produtividade permanecem armazenados no cadastro do professor. Devem ser substituídos integralmente por agregações de avaliações, atividades e mensagens.
- **Médio — relatório por período:** notas respeitam o período selecionado, enquanto frequência e engajamento ainda representam o estado acumulado/atual. A interface deve explicitar isso ou o modelo deve versionar todas as métricas por período.
- **Médio — concorrência de login:** o BCrypt é executado dentro da transação de login. Em carga alta, medir contenção do pool Hikari e, se confirmada, separar leitura, BCrypt e emissão em transações curtas com revalidação da conta.
- **Migração:** o índice `lower(login)` está no schema de instalações novas. Bancos existentes devem verificar colisões de login antes de criar o mesmo índice.

## 9. Decisões de projeto

- O Nexo não armazena CPF, endereço, documentos ou matrícula institucional do aluno.
- O papel `ADMIN` cuida de privilégios e auditoria. O `DIRETOR` cuida da operação pedagógica e de contas não privilegiadas.
- O backend decide autorização. Guards e botões do frontend não são barreiras de segurança.
- Ausência de histórico é um estado próprio e não um valor zero.
- O seed é ferramenta de desenvolvimento, não mecanismo de criação de usuário em produção.
- Telas que variam por perfil (menu, configurações, perfil) usam listas tipadas por perfil (`ITENS_DO_MENU`, `SECOES_POR_PERFIL`, `BLOCOS_POR_PERFIL`) em vez de um componente por perfil. Para mudar um perfil, edita-se a lista.
- Privacidade no servidor: nome e IP dos logs só existem na resposta para o administrador. Esconder colunas no front não conta como proteção.
- Gráficos entram por `@defer (on idle)` com `@placeholder` e `@error`. Só `grafico/` importa Chart.js e ng2-charts, e um teste de fontes (`core/fontes.spec.ts`) falha se outro arquivo importar.
- Ícones: `Icone` aceita `ic-x`, `x` e, para dado vindo do banco (por exemplo as atividades recentes do professor, gravadas como `bi-pencil-square`), um `bi-x` traduzido por `icone/mapa-bi.ts`. Nome `bi-*` sem mapa cai em `ic-info`.

## 10. Histórico da develop

### f29 — refatoramento do diretor, segurança e login

- dashboard do diretor consolidado;
- risco `SEM_DADOS` para aluno sem histórico;
- registro real de intervenção;
- frequência por turma sem distorção por ausência de chamadas;
- remoção da matrícula fabricada na evasão;
- menu do diretor com administração, contas e catálogo;
- listagem completa de contas acima de 100 registros;
- diretor impedido de alterar contas privilegiadas;
- senha provisória bloqueada no backend;
- Docker sem segredo JWT, senha ou conta padrão;
- bootstrap seguro do primeiro administrador;
- seed restrito ao H2;
- limite para uploads do chat;
- atraso artificial do login removido;
- navegação direta ao painel do papel;
- documentação versionada criada e README de implantação atualizado.

### f30 — publicação de conteúdo pelo professor sem aprovação

- Antes: só ADMIN e DIRETOR mexiam no catálogo, e o professor não tinha como criar conteúdo.
- Agora: o professor cria, edita e tira do ar o conteúdo das matérias que leciona na tela **Meus conteúdos** (`/meus-conteudos`). O conteúdo entra no ar assim que é salvo.
- API: `/api/professores/me/conteudos` (`GET /materias`, `GET ?materiaId=`, `POST`, `PUT /{id}`, `PATCH /{id}/publicado`), restrita ao perfil PROFESSOR.
- A matéria é conferida no servidor pelo id: o professor só publica e edita nas matérias do seu cadastro. Não há exclusão, porque o progresso do aluno fica preso ao conteúdo.
- Cada criação, edição e mudança de publicação entra na trilha de auditoria.
- ADMIN e DIRETOR mantêm a possibilidade de despublicar pelo catálogo, como moderação posterior. Não existe etapa de aprovação prévia.

#### f30 — ajustes após o relatório de testes de 07/12/2026

- **Matérias de professor já cadastrado:** a aba Professor de Cadastros ganhou a lista "Professores cadastrados", com "Editar matérias". API: `GET /api/professores` e `PUT /api/professores/{id}/materias`, restritas ao DIRETOR, com o mesmo limite e a mesma validação do cadastro. O cargo exibido ("Professor de …") acompanha a troca, e a alteração entra na auditoria. A tela agora explica o limite de 3 matérias.
- **Login:** o botão "Entrar" travava enquanto o Angular considerava o formulário inválido, e o clique de autopreenchimento ou automação caía num botão desabilitado. O botão só trava durante o envio, e o envio lê os valores que estão de fato nos campos.
- **Avisos falsos durante o carregamento:** a disciplina do aluno mostrava "Disciplina não encontrada" antes de o nome chegar, e o chat mostrava "Desconectado" e "Nenhum contato disponível" antes de conectar. Os três estados passaram a ter carregamento próprio: esqueleto na disciplina e na lista de contatos, e "Conectando…" no chat.
- **Visual:** campos de texto longo (`textarea`) brancos no tema escuro corrigidos de forma global; marca d'água de fundo mais discreta (3%); logo do cabeçalho deixa de cobrir o nome e o cargo do usuário com a barra lateral aberta.
- **Meus conteúdos:** posição de cada conteúdo na ordem de estudo do aluno, rótulo do tempo de leitura sem quebrar e esqueleto no carregamento.
- **Catálogo:** setas de ordem com rótulo "Subir"/"Descer" e confirmação após reordenar; matéria sem conteúdo aparece como "Sem conteúdo", com explicação, em vez de "0/0"; separador entre resumo e tempo corrigido ("r• 1 min"); removido um texto solto que aparecia na aba Desafios.
- **Não reproduzido:** o card de evasão com "Sem sinal de evasão" / "Atenção: 0 alunos…" não existe no código. Os dois conteúdos "Teste ponta a ponta" eram sobras de verificação e foram removidos do banco de teste.
- **Pendente de decisão:** criação de desafios pelo professor.

#### f30 — correções após a rodada 2 de testes (07/12/2026)

- **Login com senha errada travava em "Entrando…":** a aplicação roda sem zone.js, e a tela só redesenha quando um signal (ou um evento do template) avisa o Angular. O erro do login mexia apenas em campos comuns, então a resposta 401 chegava em ~0,1 s, mas a mensagem "Credenciais inválidas" nunca aparecia e o botão ficava desabilitado. O estado da tela de login passou para signals. Reproduzido e confirmado no Chrome antes e depois da correção, e coberto por `login.spec.ts`, que falha com o código antigo.
- **Mesmo defeito em outras telas:** em Avaliações, Diário de Classe e Notas e Engajamento, as mensagens de erro de chamadas à API nunca apareciam, e as de sucesso não sumiam sozinhas. As mensagens dessas telas também passaram para signals.
- **Reordenação sem confirmação no Catálogo:** a mensagem estava prevista, mas não tinha entrado no código. Agora "Descer"/"Subir" confirmam a nova posição.
- **"Olá, !" no painel do aluno:** a saudação era desenhada antes de o painel chegar. Ela passa a usar o nome da sessão enquanto carrega.
- **Atenção para testes e implantação:** o sistema é um PWA com service worker. Quem já abriu uma versão pode continuar recebendo a anterior depois de uma atualização, até o service worker baixar a nova. Para testar uma versão nova: recarregar a página duas vezes ou usar uma janela anônima.

#### f30 — aprovação e merge

- Rodada 3 de testes (Muse) concluída sem falhas: login com senha errada, confirmação ao reordenar, saudação do aluno, mensagens das telas do professor e regressão das rodadas anteriores.
- A f30 foi mesclada na develop depois dessa aprovação.
### 31 — visual do Diretor (SPEC-21 e SPEC-22)
- **SPEC-21, menu do Diretor alinhado ao do Professor:** só `nexo/src/app/menu-diretor/menu-diretor.scss` mudou. Raio `var(--nx-radius-card, 14px)` (era 20 px), fonte 17 px (era 16 px), ícone 22 px (era 20 px), `transition` de fundo e cor. O hover usa a marca a 10% no fundo e `--nx-brand` no ícone, no lugar do roxo fixo `#9b2fff` / `rgba(155, 47, 255, …)`. O item ativo ganhou a sombra derivada de `--nx-brand-deep` a 30% e o estado ativo com hover (marca profunda com 15% de preto). Ordem, texto e destino dos links não mudaram (`menu-diretor.html` intacto).
- **Escopo (spec nexo-diretor-cor, substitui a decisão anterior):** o Diretor entra no escopo do redesign. O `$nx-escopo` de `nexo-tokens.scss` virou `:where(.app-layout)`, sem seletor por perfil, e vale para Diretor, Professor, Admin e Aluno. Cartões, campos, botões, tipografia, fundo e cabeçalho do Diretor passam a usar a paleta nova. Os tokens `--nx-brand` e `--nx-brand-deep` continuam em `:root` e no tema escuro.
- **SPEC-22, cabeçalho com a barra aberta:** medido nas larguras 900, 1000, 1100 e 1200 px, barra aberta e fechada, com o nome e o cargo reais e com nome e cargo longos. Não houve interseção entre botão de menu, título, logo e bloco do usuário, nem rolagem horizontal. Nome e cargo longos ficam com reticências (220 px). A logo some de 900 a 1199 px com a barra aberta e aparece em 1200 px e com a barra fechada. As regras da F30 já atendiam: nenhuma correção em `styles.scss` foi necessária.
- **Verificação automatizada:** `nexo/scripts/verificar-diretor-visual.mjs` dirige o Chrome sem interface por CDP (WebSocket nativo do Node, sem pacotes), entra pelo login real com os usuários do seed e compara Diretor e Professor nos temas claro e escuro. Resultado: cores, raio, fonte e ícone iguais em hover, ativo e ativo com hover; marca #6D28D9/#5B21B6 no claro e #A78BFA/#7C3AED no escuro. Uso: servir `nexo/dist/nexo` e a API na mesma origem e rodar `node scripts/verificar-diretor-visual.mjs http://127.0.0.1:4310`. Código de saída 0 = tudo certo.
- **Divergências da spec:**
  - (Resolvida pela spec nexo-diretor-cor) A cor do ícone e do texto em repouso do Diretor era #6C757D (claro), diferente do Professor (#4B4566), porque o `$nx-escopo` excluía o Diretor. Com o Diretor no escopo as cores são iguais nos quatro perfis.
  - O Chrome sem interface não aplica `:hover` a partir de eventos de mouse do CDP numa aba sem foco. O verificador força a pseudo-classe com `CSS.forcePseudoState`, que aplica a mesma regra do CSS.
  - (Resolvida pela spec nexo-diretor-cor) O hover dos 3 riscos em `styles.scss` usava roxo fixo; agora usa a marca a 10% (`color-mix`).
- **Spec nexo-diretor-cor, cor do menu e das telas do Diretor:**
  - **Diagnóstico:** o Diretor tinha a paleta antiga por causa da exclusão no `$nx-escopo`; era correção parcial, não um problema de ambiente. O "antes" medido (`...\spec1-diretor-cor\antes\saida-antes.txt`) registrou 202 divergências do Diretor contra Professor, Admin e Aluno (bordas, texto e ícone em repouso, fundo escuro, cabeçalho, família do título, hover dos 3 riscos, painel do usuário, raio de cartão de 18 px).
  - **Mudanças:** `$nx-escopo` agora é `:where(.app-layout)`; as cores fixas `#9b2fff` e `rgba(155, 47, 255, …)` de 16 arquivos SCSS viraram `var(--nx-brand, #6D28D9)` ou `color-mix(...)` (cores de estado verde, vermelho, âmbar e azul ficaram como estavam). O gráfico de `relatorios-diretor.ts` lê `--nx-brand` por `corMarcaComOpacidade(0.55)` (reserva #6D28D9), com teste unitário em `relatorios-diretor.spec.ts`. `grep` por `#9b2fff` e `rgba(155,47,255` em `nexo/src`: zero ocorrências. `menu.scss` não precisou de alteração.
  - **Verificador_Cor:** `nexo/scripts/verificar-diretor-cor.mjs` (CDP, sem pacotes; `NEXO_SENHAS` aponta um JSON com a senha de cada perfil, `NEXO_EVIDENCIAS` a pasta das capturas). Mede menu (repouso, hover, ativo), cabeçalho, 3 riscos e Menu_Usuario nos quatro perfis, tema claro e escuro, 1366 e 390 px, e varre 15 telas do Diretor (rolagem horizontal, título, cartão ou tabela e erros de console). Depois da mudança: código de saída 0, valores idênticos nos quatro perfis, contraste do link em repouso 18,09:1 (claro) e 16,45:1 (escuro), do item ativo 8,98:1 e 5,70:1, troca de tema pelo Menu_Usuario sem recarregar confere a paleta no menu e no cabeçalho. Nenhuma correção de layout foi necessária.
  - **Telas conferidas:** `/diretor-dashboards`, `/alertas`, `/evasao`, `/monitoramento`, `/relatorios`, `/inscricoes`, `/cadastro`, `/catalogo`, `/catalogo/desafios`, `/contas`, `/admin-dashboard`, `/configuracoes`, `/perfil`, `/mensagens`. `/desafios` é exclusiva do Aluno (`roleGuard('aluno')`): o Diretor é redirecionado para `/diretor-dashboards`, o esperado, e o script registra isso como informação.
- **Pendência humana:** conferência visual final das capturas em `C:\Users\olafe\Documents\nexo-31-evidencias\spec1-diretor-cor\`.

### 31 — redução de repetição (SPEC-01 a SPEC-06)
- **SPEC-01, sem `.zip` no repositório:** `.gitignore` ganhou `dist.zip`, `/nexo/dist.zip`, `/nexo/dist` e `*.zip`; `.dockerignore` ganhou `*.zip` (`**/dist` já existia e nenhum `COPY` dos Dockerfiles usa `.zip`). O job `build-frontend` do CI roda `git ls-files '*.zip'` logo após o checkout e falha com `::error::` citando o arquivo. A lógica do passo foi testada num repositório descartável: sem `.zip` sai 0; com `b.zip` rastreado sai 1 e cita o arquivo.
- **SPEC-02, menu lateral único:** `menu/menu-itens.ts` guarda a lista de itens por perfil (`ITENS_DO_MENU`); `menu/menu.ts` recebe `perfil` e desenha os links; `app.html` usa um só `<app-menu [perfil]="usuario.role" />`. O SCSS é o do professor já alinhado (`--nx-brand`, raio de card, fonte 17 px, ícone 22 px). `styles.scss` e `nexo-tokens.scss` passaram a usar `app-menu`; o escopo do redesign segue excluindo o diretor por `:has(app-menu[data-perfil='diretor'])`. O bloco de `nexo-tokens.scss` que reaplicava o visual novo ao `app-menu-admin` foi removido, porque agora é o mesmo SCSS. A rota `/menu-diretor` redireciona para `/diretor-dashboards`. Para mudar o menu de um perfil, edite só `menu-itens.ts`.
- **SPEC-03, um chat e um socket:** o `WebSocket` só é criado em `api/chat-socket.service.ts` (conferido por busca). `/comunicacao` ficou com Avisos, Fila de Dúvidas e Perfil do Aluno; a aba "Chat" e todo o código de conversa legado (`mensagens`, `mensagemSelecionada`, `textoResposta`, `enviarResposta`, `listarConversas`, `responder`) saíram. A aba inicia em Avisos e `/comunicacao?aba=mensagens` redireciona para `/mensagens`. O professor ganhou o item "Chat" no menu, depois de "Comunicação". `chat.ts` expõe `statusConexao` (`Conectando`, `Conectado`, `Desconectado`). Campos de `comunicacao.ts` alterados após resposta HTTP (`turmaSelecionada`, rascunho e painel do aviso) viraram `signal`, por causa da ausência de zone.js.
- **SPEC-04, uma tela de configurações:** `configuracoes/configuracoes.ts` desenha as seções de `SECOES_POR_PERFIL` (`config-secoes.ts`, que traz o inventário das quatro telas antigas) com `ngComponentOutlet`; a contagem é aluno 7, professor 6, diretor 4 e admin 4. Aparência e Conta são componentes únicos (`secoes/secoes-comuns.ts`); as seções de cada perfil ficam em `secoes/secoes-*.ts` e usam `SecaoCard` e `ConfigSwitch`. `PerfilSettings` passou a ser exportada de `settings-store.ts` e `servicoDoPerfil` (`servico-perfil.ts`) é usada pelo `app.ts` e pela seção Aparência. `core/fontes.spec.ts` falha se `nexo_tema` ou `data-theme` aparecerem fora de `settings-store.ts` e do logo. Services e models de `configuracao-*` ficam. O diretor perdeu só a diferença de maiúscula em "Modo Escuro". Pendência: os `.ts`, `.html` e `.scss` antigos de `configuracao-*` continuam no disco, sem uso, porque o `git rm` foi bloqueado pelo ambiente.
- **SPEC-05, uma tela de perfil:** `perfil/perfil.ts` ficou só com o cabeçalho (foto, nome, edição) e desenha os blocos de `BLOCOS_POR_PERFIL` (`perfil-blocos.ts`) com `ngComponentOutlet`: aluno `PerfilAlunoBloco` (estatísticas, progresso semanal e por matéria, com `signal`), professor `PerfilProfessor`, diretor `PerfilDiretor` e admin sem bloco (só o cabeçalho). O "Progresso por Matéria" do aluno continua com valores fixos de demonstração (achado registrado). O SCSS do aluno saiu de `perfil.scss` para `perfil-aluno-bloco.scss`, junto com as regras `.achievement-item` e `.stats-title`, que ninguém usava.
- **SPEC-06, uma tela de logs, só do admin:** a pasta `auditoria/` virou `logs/` (componente `Logs`, com `logs-sistema/` e `logs-tabela.scss` dentro) e a rota passou a `/logs` com `roleGuard('admin')`; `/auditoria` redireciona para `/logs`; o item "Logs" do admin aponta para `/logs`. **Decisão tomada:** nome e IP continuam só para o admin, como o backend já aplica. O diretor segue recebendo 403 em `/api/auditoria/**`, não vê o item de menu e, ao abrir `/logs`, volta ao próprio painel. Por isso `RedacaoLogs`, a abertura dos endpoints ao diretor e a ocultação de colunas na tela não foram feitos, e o backend não mudou (os testes `AuditoriaTest`, `LogsSistemaTest` e `AutorizacaoTest` já afirmam o 403 do diretor).
- **Decisão sobre o cartão "Conversas":** removido da central de comunicação. Sem as conversas ali, o número não tinha mais origem; as conversas ficam em `/mensagens`.
- **Verificação (Chrome sem interface):** menu dos quatro perfis em claro e escuro idêntico ao de antes (mesmos bytes nas capturas, mesmos links e ordem); clique em cada item leva à rota e marca `active`; `/menu-diretor` termina em `/diretor-dashboards`. No chat, aluno e professor em instâncias separadas do Chrome: o indicador passou de "Conectando…" a "Conectado", a mensagem do aluno apareceu no professor e a resposta voltou, com uma conexão WebSocket por sessão; o diretor também conectou com uma conexão. Em `/comunicacao` as três abas mostraram dados, publicar aviso fechou o formulário e listou o aviso, e `?aba=mensagens` terminou em `/mensagens`.
- **Pendência:** as pastas `menu-professor/`, `menu-diretor/` e `menu-admin/` continuam no repositório, sem uso. A remoção foi bloqueada pela política de comandos do ambiente e precisa de `git rm -r` manual.
### f31 — redução de repetição e de peso do front (SPEC-01 a SPEC-08)
- **Itens:** (1) sem `.zip` no repositório e checagem no CI; (2) menu lateral único por lista de perfil; (3) um chat e um serviço de socket; (4) tela única de configurações; (5) tela única de perfil; (6) tela única de logs; (7) Bootstrap enxuto e ícones pelo Sprite; (8) gráficos sob demanda e budgets justos.
- **Rotas com redirect:** `/menu-diretor` para `/diretor-dashboards`; `/auditoria` para `/logs`; `/comunicacao?aba=mensagens` para `/mensagens`. As rotas antigas `/matriculas`, `/secretaria-dashboard` e `/meus_niveis_notas` seguem redirecionando.
- **SPEC-07, ícones:** os 54 nomes `bi-*` do inventário (HTML, `iconClass` de matérias, `icon` e `icone` de métricas, dados do backend, `sobre.scss`) e os dois do `SecaoCard` (`controller`, `universal-access`) foram para o Sprite. O componente `Icone` (`<svg app-icone nome="trend">`, no próprio `<svg>` para manter as classes `fs-*` e de cor) substituiu os blocos `@switch` com `<i class="bi">`. Entraram 15 símbolos novos (`pin`, `building`, `buildings`, `easel`, `phone`, `save`, `bulb`, `camera`, `images`, `smile`, `drop`, `ball`, `gamepad`, `access`, `volume`), com traço próprio no estilo do Sprite; o Sprite tem 81 símbolos. O input `iconeBi` do `SecaoCard` foi removido. A marca de verificação de `sobre.scss` (antes um glifo da fonte) virou máscara SVG. `bootstrap-icons` saiu do `angular.json` e do `package.json`. O teste `icone.spec.ts` confere que todo valor de `MAPA_BI` existe no Sprite, e `fontes.spec.ts` falha se `bi-*` voltar a `src/app` ou aos SCSS.
- **SPEC-07, Bootstrap:** `src/styles/bootstrap-enxuto.scss` importa por SCSS só reboot, tipografia, containers, grade, tabelas, formulários, botões, transições, dropdown (menu do usuário), badge, alert, progress e `visually-hidden`, e filtra `$utilities` às famílias citadas nos templates. Ficaram de fora cards, modal, navbar, nav, tooltip, popover, accordion, carrossel, list-group, toasts, offcanvas, spinners, placeholders e as demais. O deprecation de `@import` do Bootstrap 5.3 é silenciado em `stylePreprocessorOptions`.
- **SPEC-08, gráficos:** `grafico/grafico.ts` (`app-grafico`) é o único que importa Chart.js e ng2-charts e registra só barras, eixos, legenda e dica. As quatro telas (`diretor-dashboard`, `monitoramento-docente`, `relatorios-diretor`, `notas-engajamento`) usam `@defer (on idle)`. Os dados do gráfico do diretor e de `notas-engajamento` passaram a `signal`/`computed`.
- **Medições (build de produção, `--stats-json`):**

| Medida | Antes | Depois |
|---|---|---|
| CSS inicial (bruto / transferido) | 342,26 kB / 37,68 kB | 142,68 kB / 17,43 kB |
| Bundle inicial total (bruto / transferido) | 685,83 kB / 133,67 kB | 493,97 kB / 116,24 kB (486,25 kB / 113,44 kB só com a SPEC-07; o runtime do `@defer` somou cerca de 7,7 kB) |
| Chunk do gráfico (bruto / transferido), baixado por diretor e professor nas telas com gráfico | 208,51 kB / 62,20 kB (Chart.js com todos os registráveis) | 164,59 kB / 50,23 kB |
| Fontes de ícone (`woff2` + `woff`) | 134.044 + 180.288 bytes | removidas |
| Budget inicial (erro / aviso) | 5 MB / 2 MB | 592.770 B / 543.373 B |
| Budget por componente (erro / aviso) | 100 kB / 30 kB | 8.472 B / 7.766 B (maior medido: `chat.scss`, 7,05 kB) |
- **Verificação (Chrome sem interface, 4 perfis, 37 telas):** elementos `<i class="bi">` caíram de 11 para 0; os `<svg><use>` subiram de 615 para 626 (os 11 ícones migrados) e nenhum `href` aponta para símbolo inexistente; nenhum erro de console. A impressão de layout (posição e tamanho de cada elemento) com o Bootstrap enxuto é igual à anterior em todas as telas, exceto 4 elementos de dados que mudam sozinhos (a tela de logs). Gráficos: o chunk é pedido só em `/diretor-dashboards`, `/monitoramento`, `/relatorios` e `/notas-engajamento`; o `canvas` aparece com dimensão nas quatro; com a URL do chunk bloqueada, aparece "Não foi possível carregar o gráfico."
- **Pendências:** conferência visual humana das capturas (em especial os 15 ícones novos, de traço próprio, no lugar dos glifos do Bootstrap Icons); as pastas `menu-professor/`, `menu-diretor/`, `menu-admin/` e os arquivos antigos de `configuracao-*` seguem no disco sem uso (`git rm` bloqueado pelo ambiente); decisão humana de abrir os logs ao diretor ficou como "sem acesso".
### f31 — divisão de telas (SPEC-09 a SPEC-15)
- **Itens:** (SPEC-09) Desafios saem do Catálogo para `/catalogo/desafios`; (SPEC-10) Alertas do diretor em `/alertas`; (SPEC-11) correções pendentes do professor em `/correcoes-pendentes`; (SPEC-12) Diário de Classe em `/diario-classe/frequencia` e `/diario-classe/conteudo`; (SPEC-13) `/meu-progresso` do aluno; (SPEC-14) chat em telas separadas até 768 px; (SPEC-15) fim do `inscricoes-wrapper`, com `/materias` e `/inscricoes` roteadas por perfil. Sem endpoint novo e sem mudança de modelo; os testes novos de autorização ficam em `DivisaoTelasAutorizacaoTest`.
- **SPEC-09:** `Catalogo` ficou só com conteúdos (sem abas) e ganhou o link "Ver desafios". `CatalogoDesafios` (`catalogo-desafios/`) tem a lista e a publicação, com "Tentar novamente" e link de volta. Rota com `roleGuard('admin','diretor')`; o menu segue com um único item "Catálogo". Desafios não têm reordenação (fora de escopo). No Backend, aluno e professor recebem 403 em `GET /api/admin/catalogo/desafios` e em `PATCH .../desafios/{id}/publicado`.
- **SPEC-09, verificação (Chrome sem interface):** diretor em `/catalogo` sem abas, link para `/catalogo/desafios`, despublicar e republicar um desafio, link de volta; admin acessa; aluno vai para `/dashboards` e professor para `/professor-dashboard`. Capturas em `Documents\nexo-31-evidencias\bloco-b\SPEC-09-*.png`.
- **SPEC-10:** as regras dos alertas (Cadastros, Risco de Evasão, Correções, Baixa Frequência) viraram a função pura `montarAlertas` em `diretor-dashboard/alertas.util.ts`, usada pelo painel e pela nova tela `Alertas` (`/alertas`, só diretor, com "Tentar novamente"). O painel trocou a lista por um cartão "N alertas" com link para `/alertas`; o menu do diretor ganhou "Alertas". `AlertaView.nivel` passou a `'alta' | 'media'`. No Backend, aluno, professor e admin recebem 403 em `/api/diretor/dashboard`, `/api/evasao/risco` e `/api/monitoramento/professores`.
- **SPEC-10, verificação:** o resumo do painel e a lista de `/alertas` mostram a mesma contagem (2 com o seed); professor, aluno e admin em `/alertas` vão para o próprio painel.
- **SPEC-11:** `CorrecoesPendentes` (`/correcoes-pendentes`, só professor) mostra a fila em tabela somente leitura (avaliação, turma, data, pendentes) e o total; não há botão "Corrigir", porque o sistema não tem ação de corrigir. `Avaliacoes` perdeu a aba "Fila de Correção" e a coluna de ações sem função, e ganhou o link "Ver correções pendentes (N)" (o contador vem da mesma chamada, no signal `totalCorrecoes`). No painel do professor o cartão "Correções Pendentes" inteiro leva a `/correcoes-pendentes`. O menu do professor ganhou "Correções". No Backend, aluno e admin recebem 403 em `GET /api/avaliacoes/fila-correcao` e o professor recebe 200.
- **SPEC-11, verificação:** o contador do painel, o total da tela e o do link em `/avaliacao` coincidem (12 com o seed); aluno, diretor e admin em `/correcoes-pendentes` vão para o próprio painel.
- **SPEC-12:** o Diário de Classe virou duas telas do professor: `DiarioFrequencia` (`/diario-classe/frequencia`: turma, data, estatísticas, chamada, "Marcar Todos Presentes", salvar e exportar CSV) e `DiarioConteudo` (`/diario-classe/conteudo`: turma, data, título, descrição, observações e histórico). Os campos Disciplina e Horário, que não eram enviados ao Backend, saíram. As duas telas compartilham `diario-classe-comum/diario-turmas.ts` (carga das turmas com a primeira escolhida, formato de data e data de hoje). `/diario-classe-professor` redireciona para `/diario-classe/frequencia` (`pathMatch: 'full'`); o menu do professor trocou "Diário de Classe" por "Frequência" e "Conteúdo ministrado"; o diretório `diario-classe-professor/` foi removido com `git rm`. Estado das telas em signals (campos do formulário incluídos). No Backend, `POST /api/turmas/{id}/conteudos` devolve 403 para diretor, aluno e admin, e `GET/POST .../frequencia` devolvem 403 para o aluno.
- **SPEC-12, verificação:** o redirect antigo termina em `/diario-classe/frequencia`; marcar um aluno ausente e salvar persiste após recarregar; o conteúdo vazio é recusado antes do Backend; um conteúdo registrado aparece no topo do histórico e o formulário limpa; aluno, diretor e admin nas três rotas vão para o próprio painel. A chamada de teste foi restaurada (todos presentes) e o registro de verificação ficou no histórico do banco local.
- **SPEC-13:** `MeuProgresso` (`/meu-progresso`, só aluno) lista as matérias da etapa do aluno com "x de y conteúdos", barra de `percentual` e link para `/disciplina/{id}`, mais o progresso geral (média dos percentuais, 0 sem matérias), com estados de carregando, vazio e erro. O painel do aluno ganhou a linha "Progresso geral nas matérias" com link para a tela; se `GET /api/aluno/materias` falhar, só essa linha some (signal `progressoGeral` volta a `null`). O menu do aluno ganhou "Meu progresso". No Backend, professor, diretor e admin recebem 403 em `/api/aluno/materias` e o aluno recebe 200.
- **SPEC-13, verificação:** painel do aluno mostra resumo e link, `/meu-progresso` lista as 10 matérias do seed e o link abre `/disciplina/1`; professor em `/meu-progresso` vai para `/professor-dashboard`; sem erros no console.
- **SPEC-14:** o `Chat` de `/mensagens` separa lista e conversa até 768 px. Signals `estreito` (de `matchMedia('(max-width: 768px)')`, ouvinte removido no `ngOnDestroy`), `conversaAberta`, `mostrarLista` e `mostrarConversa`; `selecionar()` abre a conversa e `voltar()` volta à lista sem limpar o contato. As duas colunas ganham `d-none` conforme esses signals e o cabeçalho da conversa ganha o botão "Voltar", só na largura estreita. Sem `?com=`, a largura estreita não seleciona contato (mostra a lista); `?com=` válido abre a conversa em qualquer largura; `?com=` inexistente cai no primeiro contato no desktop e na lista no mobile. Acima de 768 px nada muda. O SCSS ganhou um bloco `@media (max-width: 768px)` de altura.
- **SPEC-14, verificação (Chrome, 390x844 mobile e 1366x900):** aluno no mobile vê só a lista, toca no professor e vê só a conversa com "Voltar"; mensagem real aluno→professor (desktop, aberto por `?com=<id do aluno>`) e resposta professor→aluno chegam em tempo real; "Voltar" mostra a lista; `?com=<id>` no mobile abre direto a conversa com o histórico; `?com=99999` mostra a lista; desktop mostra as duas colunas e sem "Voltar"; sem rolagem horizontal e campo de envio dentro da tela. As mensagens de teste ficaram no histórico do banco local.
- **SPEC-15:** `inscricoes-wrapper/` foi apagado (`git rm`; nenhuma referência restante). `/materias` carrega `Materias` e `/inscricoes` carrega `Inscricoes` direto, cada uma com `authGuard` e o guard novo `perfilOuRedireciona(permitidos, destinos)` em `core/guards.ts`: perfil permitido passa, os demais vão para o destino mapeado e, sem mapeamento, para o painel do perfil (`destinoInicial`); sem sessão vai para `/login`. `/materias` libera o aluno e manda diretor e admin para `/inscricoes` e o professor para `/professor-dashboard`; `/inscricoes` libera diretor e admin e manda o aluno para `/materias` e o professor para `/professor-dashboard`. Antes, `/materias` por diretor ou admin caía no painel deles e `/inscricoes` mostrava as matérias ao aluno e ao professor. O wrapper também dava `display: block`, largura total e fundo ao conteúdo; as telas ficaram com a largura e o fundo do layout (medido: mesmo recuo do restante do sistema). `/matriculas` segue redirecionando para `/inscricoes`. Testes em `guards.spec.ts` (cada perfil nas duas rotas, sem sessão, destino padrão, e as oito rotas da divisão bloqueando perfil errado) e `DivisaoTelasAutorizacaoTest` (`/api/inscricoes` e `/api/inscricoes/{id}` dão 403 para aluno e professor).
- **SPEC-15, verificação (Chrome):** aluno em `/inscricoes` vai para `/materias`; professor em `/materias` e `/inscricoes` vai para `/professor-dashboard`; diretor e admin em `/materias` vão para `/inscricoes`; `/matriculas` termina em `/inscricoes`; também seguem valendo `/diario-classe-professor`, `/menu-diretor`, `/secretaria-dashboard`, `/auditoria` e `/meus_niveis_notas`. Ao recarregar a página com `navigate`, o console mostra um 401 em `/api/auth/refresh` (tentativa de restaurar sessão), que já existia antes e não vem desta spec.
- **Rotas novas da divisão de telas e acesso por perfil** (o Backend repete cada regra com `@PreAuthorize`):

| Rota | Aluno | Professor | Diretor | Admin |
|---|---|---|---|---|
| `/catalogo`, `/catalogo/desafios` | painel | painel | acesso | acesso |
| `/alertas` | painel | painel | acesso | painel |
| `/correcoes-pendentes`, `/diario-classe/frequencia`, `/diario-classe/conteudo` | painel | acesso | painel | painel |
| `/meu-progresso` | acesso | painel | painel | painel |
| `/materias` | acesso | painel | `/inscricoes` | `/inscricoes` |
| `/inscricoes` | `/materias` | painel | acesso | acesso |

"painel" é o redirect do `roleGuard` para o painel do próprio perfil. Redirects de rotas antigas: `/diario-classe-professor` para `/diario-classe/frequencia` e `/matriculas` para `/inscricoes`.
- **Requisitos da divisão de telas:** RF32, RF33 e RF34 (seção 6) e o chat único com telas separadas até 768 px (SPEC-14).
### f31 — desempenho mobile (SPEC-16 e SPEC-17)
- **SPEC-16 (listas longas):** criado `core/paginacao-incremental.ts` (`fatiar`, `TAMANHO_LOTE = 20`, função pura). A spec cita telas do estado inicial; foram adaptadas às telas atuais: o **Catálogo** hoje só tem conteúdos (desafios em `/catalogo/desafios`), os **contatos do chat** são o componente único `Chat` de `/mensagens` (com o modo lista/conversa da SPEC-14) e os **logs** ficam em `/logs` (só admin).
  - **Contatos do chat:** `cdk-virtual-scroll-viewport` (`ScrollingModule` só no `Chat`), `itemSize` 84 px (cartão de 76 px medido mais 8 px de espaço, que virou `padding-bottom` de `.contato-linha`, porque o viewport não considera margem), `trackBy` por `id`. A altura do viewport é o menor valor entre `n × 84`, 520 px e `100dvh − 220px`. A linha ganhou `role="button"`, `tabindex="0"`, Enter e Espaço e foco visível, porque era um `div` só com clique.
  - **Catálogo e Meus Conteúdos:** cards de altura variável, então paginação incremental com "Carregar mais (N de M)", signal `lotes` que volta a 1 ao trocar de matéria (não há busca nem filtro nessas telas). No Catálogo, mover um item para além do lote exibido amplia o lote para o item continuar visível; as setas usam o índice real, pois a fatia começa em 0.
  - **Logs:** o servidor limita a página a 100 linhas (`TAMANHO_MAXIMO`) e a tela pede 25, então nunca passa de 100; mantida a paginação do servidor, sem rolagem virtual (critério 1.7). Registrado como decisão.
  - **Testes:** `paginacao-incremental.spec.ts` (vazia, menor que o lote, lote exato, vários lotes, lote inválido), `catalogo.spec.ts` (20, 40, 45 sem repetir e botão some) e, no `chat.spec.ts`, 500 contatos com no máximo 40 linhas e a linha operável pelo teclado.
  - **Verificação (Chrome sem interface, 390x844, respostas sintéticas via `Fetch.fulfillRequest`):** com 500 contatos há 9 nós `.contato-item` no DOM (11 após rolar até o contato 299); no Catálogo e em Meus Conteúdos com 45 itens: 20, 40 e 45 linhas, 45 títulos únicos e botão oculto ao final. Evidências em `Documents\nexo-31-evidencias\bloco-c\spec16\`. A tecla Enter foi disparada por `KeyboardEvent` no elemento focado, porque o Chrome sem interface não entregou `Input.dispatchKeyEvent` à aba. O 403 em `/api/chat/{id}` do contato sintético é esperado.
- **SPEC-17 (service worker seguro e aviso de nova versão):**
  - **`ngsw-config.json`:** o grupo `app` (`prefetch`) ficou só com `/favicon.ico`, `/favicon.svg`, `/index.html`, `/manifest.webmanifest`, `/main-*.js`, `/polyfills-*.js` (não existe sem zone.js; o padrão fica para não depender disso) e `/styles-*.css`: 6 arquivos no lugar de 73. Chunks, imagens e fontes vão para `lazy` com `updateMode: prefetch`. Os chunks de `modulepreload` da primeira tela também caem em `lazy`, porque o nome com hash não os distingue dos chunks de rota; são guardados na primeira carga e baixados de antemão na atualização. `navigationUrls` mantém `!/api/**`, `!/ws/**` e `!/h2-console/**`.
  - **Auditoria dos GET de `nexo/src/app/api/*.service.ts` e lista positiva:** o `dataGroup` `api-conteudo-materia` (`freshness`, `timeout` 3s, `maxAge` 1h, `maxSize` 50) cobre só `/api/materias/*/conteudos`: o texto publicado de uma matéria, igual para todo usuário autorizado (o servidor confere a etapa do aluno antes de responder). Toda rota nova nasce sem cache.
| Rota (GET) | Classificação | Motivo |
|---|---|---|
| `/api/materias/{id}/conteudos` | cacheável | conteúdo publicado, igual para todos que podem ver a matéria |
| `/api/auth/**` (login, refresh, `me`), `/api/chat/**` (contatos, histórico, anexos, `ws-ticket`), `/api/fotos/**` | sensível (fixa) | credencial, conversa privada e foto de perfil |
| `/api/materias` | sensível | a lista muda por perfil e, para o aluno, pela etapa |
| `/api/aluno/**` (dashboard, notas, matérias, concluídos), `/api/turmas/{id}/notas`, `/frequencia`, `/conteudos`, `/api/alunos/**` (incluindo observações) | sensível | notas, frequência, progresso e observações pedagógicas |
| `/api/auditoria/**` (eventos, logs, resumo), `/api/admin/**` (dashboard, contas, catálogo, desafios) | sensível | auditoria, logs e administração |
| `/api/diretor/dashboard`, `/api/evasao/risco`, `/api/relatorios/**`, `/api/monitoramento/professores`, `/api/inscricoes/**`, `/api/cadastros-pendentes/**`, `/api/professores`, `/api/usuarios/**` | sensível | dados pessoais e de gestão |
| `/api/professor/**`, `/api/avaliacoes/**`, `/api/avisos`, `/api/duvidas`, `/api/questoes`, `/api/aluno/desafios/**`, `/api/professores/me/**`, `/api/configuracoes` | sensível | variam por usuário ou são de um usuário |
  - **Limpeza (`core/cache-dados.service.ts`):** `limparDados()` esvazia todo cache cujo nome tem `:data:` (conteúdo, `lru` e `age` do ngsw), tolera a falta da Cache API e nunca lança. Decisão: esvazia as entradas em vez de `caches.delete`, porque o service worker mantém aberto o objeto de cada cache de dados; apagado por fora, ele passava a gravar num cache solto e nada mais entrava no Cache Storage até ele reiniciar (medido no Chrome). `AuthService.logout()` (agora `async`) limpa antes de limpar a sessão e, se a limpeza falhar, conclui o logout e recarrega a página; o refresh falho do `auth.interceptor` passa pelo mesmo `logout()` e só depois navega ao login; o refresh recusado em `restaurarSessao` também limpa. Troca de usuário: `localStorage['nexo.ultimoUsuarioId']` guarda só o id; login ou refresh de outro id limpa o cache antes de gravar a sessão (antes da primeira tela autenticada), e o logout apaga o id.
  - **Sem rede:** `restaurarSessao` mantém o perfil salvo quando o refresh falha por rede (status 0 do navegador ou 504 do service worker), para a tela abrir com os dados da última visita; voltando a rede, o 401 sem token faz o interceptor renovar pelo cookie. Antes, abrir o app offline mandava para o login. `DisciplinaDetalhe` passou a tratar falha da lista de matérias como título genérico "Disciplina" (não "Disciplina não encontrada"), para mostrar o conteúdo vindo do cache; a matéria fora da lista continua "não encontrada".
  - **Aviso de nova versão:** `core/atualizacao.service.ts` (`ServicoDeAtualizacaoService`, signals `novaVersao` e `falha`) assina `versionUpdates` (`VERSION_READY` liga o aviso; `VERSION_INSTALLATION_FAILED` e `unrecoverable` ligam a falha) e chama `checkForUpdate()` no início e ao voltar ao primeiro plano, no máximo a cada 10 minutos; sem `SwUpdate` ativo não faz nada. `AvisoVersao` (`aviso-versao/`, standalone, OnPush, `role="status"`) é uma faixa fixa no layout raiz com "Atualizar agora" (`activateUpdate()` e recarga) ou "Não foi possível atualizar. Recarregue a página." com "Recarregar". `registerWhenStable:30000` mantido.
  - **Testes:** `ngsw-config.spec.ts` (nenhum padrão casa com `/api/auth/x`, `/api/chat/anexos/1`, `/api/fotos/1` e outras 14 rotas sensíveis; só a lista positiva; `freshness`, 3s, até 1h e 50; `prefetch` sem `/*.js`), `cache-dados.service.spec.ts`, `atualizacao.service.spec.ts`, `auth.service.spec.ts` (ordem limpar e depois sessão, falha com recarga, troca de usuário, refresh recusado e sem rede) e `auth.interceptor.spec.ts` (refresh falho: logout e depois login). `disciplina-detalhe.spec.ts` cobre o título genérico. Sem mudança no Backend (as respostas de `/api` já saem com `Cache-Control: no-store` do Spring Security, que o ngsw não respeita; por isso a lista positiva).
  - **Verificação (Chrome sem interface, build de produção em 127.0.0.1:4310, perfil de navegador próprio, service worker ativo, sem bypass):** (a) depois de navegar como aluno por oito telas, o cache de dados tem só `/api/materias/1/conteudos` e `/api/materias/2/conteudos`; nenhum cache tem `/api/auth`, `/api/chat` ou `/api/fotos`. (b) depois do "Sair", os três caches `:data:` têm 0 entradas e `nexo.ultimoUsuarioId` sumiu. (c) professor no mesmo perfil depois do logout do aluno: nenhuma URL de dados; aluno com cache cheio e professor entrando sem logout (sessão apagada): o cache de dados foi esvaziado e o id passou a 2. (d) com o servidor desligado, `/disciplina/1` abre logada com os seis títulos da última visita, e `/meu-progresso` (fora do cache) mostra "Não foi possível carregar seu progresso." e "Tentar novamente"; com a API atrasada 6 s e o conteúdo da matéria 20 s, o conteúdo aparece em 12,2 s (veio do cache, após o `timeout` de 3 s). (e) build 1 aberto, rebuild com uma `meta` nova no `index.html` servido no mesmo endereço: na primeira abertura o aviso "Nova versão disponível." aparece em 0,9 s; "Atualizar agora" recarrega já no build 2, sem aviso. Scripts `spec17a.mjs`, `spec17e.mjs` e `lib17.mjs` e capturas em `Documents\nexo-31-evidencias\bloco-c\spec17\`.
  - **Pendências humanas:** aviso de nova versão num deploy real e PWA instalado em Android; o 504 do service worker sem rede é tratado como "sem rede", então um 504 real do proxy de produção também mantém o perfil salvo (a próxima chamada com rede decide pelo cookie).
- **SPEC-18 (imagens e fontes):**
  - **Mapa de imagens:** das 19 imagens de `src/assets/imagensProjeto/`, só 4 SVG (logos) e `medalhinha.png` são referenciadas em `src/`. As 14 restantes (`grafico1.png` 634.957 bytes, `logo-nexo-dark-metade.png` 427.237, `logo-nexo-light-metade.png` 280.822, `logo-nexo-dark.png`, `logo-nexo-light.png`, `gabrielZapelini.png`, `logo-nexo-v2-*.png`, `logo-nexo-v2-mark*`, `matematica.jpg`, `biologia.png`, `historia.png`, `portugues.png`, `meda.avif`) não são citadas por nenhum template, estilo ou manifesto: são órfãs. Nada foi apagado do repositório; elas passaram a ficar fora do build (lista `ignore` no `assets` do `angular.json`), então não chegam ao `dist` nem ao cache do service worker. Como o spec previa converter as grandes, e elas não são usadas, a conversão delas seria trabalho sem efeito; a decisão sobre apagá-las é humana.
  - **Conversão:** `medalhinha.png` (512x512, 20.815 bytes, exibida a 38 px) virou `medalhinha.webp` 128x128 (4.220 bytes, 3,4x a densidade de 38 px em DPR 3), com `sharp` instalado numa pasta temporária fora do repositório. O PNG original continua no repositório (a remoção foi bloqueada pelo ambiente) e também está na lista `ignore`; remover é pendência humana. Ícones de `public/icons/` seguem em PNG.
  - **Carregamento:** auditadas todas as `<img>` de `src/app`. As fora da primeira tela já tinham `loading="lazy"` e `decoding="async"`; as da primeira tela (logos SVG, avatar do cabeçalho) não têm lazy e nenhuma recebeu `fetchpriority` (a primeira tela é texto, o LCP não é imagem). O anexo de imagem do chat ganhou `loading="lazy"` e `decoding="async"`; a medalha ganhou `width="38" height="38"`. Outras `<img>` com origem dinâmica (anexos do chat, prévia da foto) mantêm as dimensões de CSS.
  - **Fontes:** as duas famílias já são variáveis, então um arquivo atende todos os pesos usados (500 a 800 em `styles.scss`, `nexo-tokens.scss` e componentes). Os `index.css` dos pacotes traziam os subconjuntos latin, latin-ext e vietnamita (5 arquivos, 99.056 bytes no `dist/media`); agora `src/styles/fontes.css` declara só o `latin` de cada família (2 arquivos, 61.500 bytes, copiados para `public/fonts/` com nome estável), com `font-display: swap`. Preload só de `figtree-latin-wght-normal.woff2` (texto) no `index.html`; `/fonts/**` entrou no grupo `lazy` do `ngsw-config.json`. Limite: caracteres fora do latin (por exemplo, nomes com letras do polonês ou vietnamitas) caem na fonte do sistema.
  - **Peso depois:** `public/` 87.801 → 149.301 bytes (as fontes mudaram de lugar); `src/assets/` 1.731.925 bytes no repositório, mas 28.598 bytes no `dist/nexo/assets` (antes 1.723.774 bytes iam inteiros para o `dist`). Bytes transferidos de fonte na primeira carga: sem mudança (os mesmos dois arquivos latin, 61.500 bytes); o ganho de fonte está no `dist` e no cache, não na rede.
  - **Verificação (Chrome sem interface, 390x844 DPR 2, build de produção):** login, dashboard do aluno e Níveis e Notas sem erro de console; todas as `<img>` carregadas (`complete`, `naturalWidth` maior que 0); a medalha tem 128x128 natural exibida em 38x38 (sem ampliação, logo não fica borrada); `document.fonts` mostra Figtree e Bricolage carregadas. Capturas e saída em `Documents\nexo-31-evidencias\bloco-c\spec18\`. Comparação visual com o "antes" feita por dimensões e por captura, não por diferença de pixels.
  - **Testes:** `core/fontes-imagens.spec.ts` (todo `@font-face` com swap, faixa de peso cobre 500 a 800, arquivos existem, único preload é o do texto, `angular.json` sem `@fontsource-variable`, PNG substituído fora do build).
  - **Pendências humanas:** apagar as imagens órfãs (e `medalhinha.png`); `menu-usuario.ts` aponta para `assets/imagensProjeto/defaultUser.png` e `index.html` para `og-capa.png`, nenhum dos dois existe no repositório (achado, fora do escopo).
- **SPEC-19 (animações, sombras e alvos de toque até 768 px):**
  - **Regras (em `styles/nexo-tokens.scss`, globais, sem o escopo do redesign, então valem também para o diretor):** `@media (max-width: 767.98px)` com (1) `animation: none` nas entradas (`.main-content .row > [class*='col']`, `.icon-square`, `.icon-box`, `.progress-bar` e as de tela: `.ocupacao-barra span`, `.subject-line-fill`, `.summary-progress-fill`, `.login-form`, `.alert`, `.borda`, `.box-icone`, `.bloco.cheio`); spinners (`.girando`), pulso de gravação e de conexão e o esqueleto de carregamento continuam, porque comunicam estado; (2) o token `--nx-shadow-mobile: 0 2px 6px` no lugar das sombras de 20 a 50 px nos cartões, na janela de apagar do chat, no cartão de boas-vindas, nos menus suspensos, no link ativo do menu, na foto de perfil e no modal de detalhe (com `:not(:focus-visible)` para não apagar o anel de foco) e sem `translateY` no hover; (3) 44 px de altura mínima em `button`, `.btn`, `a.btn`, `a.gradient-btn`, `select`, `summary`, `[role=button|tab]`, campos de texto e `textarea`, 44 px de largura nos botões só de ícone (`.btn-action*`, `.seta`, `.btn-perfil-acao`), `label` que envolve checkbox ou radio com 44 px, e área de 44 px por pseudo-elemento transparente no interruptor (`.custom-switch::after`) e nos links soltos dentro de `main`. O bloco `(pointer: coarse)` de `styles.scss` foi mantido. Acima de 768 px nada mudou.
  - **Animação desligada por opção:** o `.sem-animacoes` e o `prefers-reduced-motion` já desligavam as animações do desktop (`nexo-tokens.scss` e blocos de cada tela); as regras mobile são incondicionais, então os dois casos ficam cobertos também abaixo de 768 px. O esqueleto fica estático nos dois casos (`styles.scss`).
  - **Medição por CDP (`scripts\spec19.mjs`, 390x844 DPR 2, 4 perfis, 40 telas: a inicial e todos os links do menu de cada perfil, mais `/perfil` e `/configuracoes`):** `getBoundingClientRect` de todo clicável visível (`a[href]`, `button`, `input`, `select`, `textarea`, `summary`, `[role=button|tab|link|menuitem]`, `[tabindex]`; checkbox e rádio contam pela `label` e o pseudo-elemento amplo conta pela altura dele). Antes: 429 clicáveis, 200 abaixo de 44 px (os maiores grupos: 39 interruptores de 26 px, 34 botões "Editar" de 43 px, 16 botões "Desativar" de 31 a 33 px, 16 setas de 22 px, 12 campos de nota de 38,8 px, 12 "Ver Detalhes" de 37,5 px, 10 links de matéria de 24 px). Depois: 428 clicáveis, **0 abaixo de 44 px**, nenhuma animação em curso e nenhuma sombra com blur acima de 8 px a 390 px, sem rolagem horizontal. Com movimento reduzido emulado e com `.sem-animacoes` o resultado a 390 px é o mesmo; a 1280 px ficam 71 elementos animados e 22 sombras grandes (visual do desktop preservado), e com movimento reduzido ou `.sem-animacoes` a 1280 px não resta animação alguma. Dados e capturas em `Documents\nexo-31-evidencias\bloco-c\spec19\` (`base-390.json` é o "antes", `depois-*.json` o "depois").
  - **Limites:** a medição vê o elemento ou o pseudo-elemento que amplia o toque, não o toque real; o `.sem-animacoes` foi aplicado por classe, não pela tela de Configurações; os campos de nota mantêm a largura de 72 px. As capturas foram salvas, mas a conferência visual delas é humana.
  - **Testes:** `core/mobile-css.spec.ts` (regra de `767.98px` com as animações de entrada, token de sombra de 6 px, 44 px sem o escopo do redesign, esqueleto e `.sem-animacoes` seguem valendo).
## Desempenho mobile
Medição "antes" da spec `nexo-mobile-desempenho` (SPEC-20), tarefa 1. Medida no HEAD da branch `31` (`6aa71f2`), que é o `7be90bd` mais um commit de CSS do menu do diretor, sem efeito relevante em peso ou desempenho. Dados brutos, capturas e scripts em `C:\Users\olafe\Documents\nexo-31-evidencias\mobile-antes\` e `...\scripts\`.

**Método.** Build de produção servido em 127.0.0.1 com proxy para o backend local. Chrome sem interface por CDP: 390x844, DPR 2, CPU 4x, rede 1,6 Mbps com 150 ms, service worker ignorado e cache desligado, recarga fria da tela inicial de cada perfil, três execuções (mediana). Lighthouse 12 (`npx` temporário, desempenho, preset mobile, simulado) em três execuções por perfil.

| Perfil | Métrica | Meta | Antes (HEAD 6aa71f2) | Depois |
|---|---|---|---|---|
| Aluno | LCP (CDP) / CLS / Lighthouse Performance | menor que 2,5 s / menor que 0,1 / maior que 90 | 2,34 s / 0 / 90 | 2,78 s / 0 / 91 |
| Professor | idem | idem | 2,52 s / 0 / 89 | 2,58 s / 0 / 90 |
| Diretor | idem | idem | 2,21 s / 0 / 92 | 2,24 s / 0 / 91 |
| Administrador | idem | idem | 2,30 s / 0 / 89 | 2,23 s / 0 / 92 |
| Global | Bytes da primeira carga (aluno / professor / diretor / admin) | registrar | 396 / 300 / 302 / 295 KiB | 312 / 301 / 302 / 285 KiB |
| Global | Peso de `public/` e `src/assets/` | registrar | 87.801 e 1.723.774 bytes (reconferido) | 149.301 e 1.731.925 bytes (28.598 no `dist`) |
| Global | Bundle inicial | registrar | 694,73 kB brutos, 134,71 kB estimados transferidos (css 342,77 kB bruto) | 501,82 kB brutos, 118,26 kB estimados transferidos (css 143,03 kB bruto) |

Observações: a duração de interação simulada (16 a 22 ms) é indicador auxiliar de INP e continua pendente de medição humana. O LCP do Lighthouse (2,78 a 3,42 s) usa a simulação dele e fica acima da meta no professor, no aluno e no administrador.

**Pendências humanas.** Repetir em Android real; instalar o PWA e abrir offline; rodar Lighthouse remoto por `chrome://inspect`; medir INP no painel de desempenho; publicar deploy de teste e conferir o aviso de nova versão.

### Medição "depois" (SPEC-20)
Medida no HEAD `fe7e823` da branch `31` (blocos D, A e B e SPEC-16 a SPEC-19 aplicados), com o mesmo método do "antes" e os mesmos scripts (`medir.mjs`, `login.mjs`, `lh-todos`, `resumir`): build de produção servido em 127.0.0.1:4310 com proxy para o backend local, Chrome sem interface, 390x844 DPR 2, CPU 4x, rede 1,6 Mbps e 150 ms, três execuções (mediana) e Lighthouse 12 em três execuções por perfil. **A recarga fria continua sem service worker e sem caches:** o script ignora o service worker (`Network.setBypassServiceWorker`), limpa o armazenamento da origem e desliga o cache do navegador. Por isso a tabela não mostra o ganho do cache de dados da SPEC-17 (que só aparece a partir da segunda visita, com o service worker ativo); ela mede a primeira visita, comparável ao "antes". Telas por perfil, as mesmas do "antes": aluno `/dashboards`, professor `/professor-dashboard`, diretor `/diretor-dashboards`, administrador `/admin-dashboard`. Dados brutos, capturas e JSON do Lighthouse em `C:\Users\olafe\Documents\nexo-31-evidencias\mobile-depois\` (`cdp-depois.json`, `depois.json`, `comparacao.md`, `lighthouse\`).

Importante para ler a comparação: o "antes" é o commit `6aa71f2`, anterior aos blocos D, A e B. A diferença inclui, portanto, tudo o que entrou depois (novas telas, chat, configurações), e não só as SPEC-16 a 19.

| Perfil | Métrica | Antes | Depois | Variação | Meta |
|---|---|---|---|---|---|
| Aluno | LCP (CDP) | 2,34 s | 2,78 s | +0,43 s | < 2,5 s: não atingida |
| Aluno | CLS | 0 | 0 | 0 | < 0,1: atingida |
| Aluno | Tempo até tela utilizável | 3014 ms | 2771 ms | -243 ms | registrar |
| Aluno | Bytes da 1ª carga | 396 KiB | 312 KiB | -84 KiB | registrar |
| Aluno | Lighthouse Performance (3 execuções: 87, 91, 91) | 90 | **91** | +1 | > 90: atingida |
| Aluno | LCP Lighthouse | 2,91 s | 2,84 s | -0,07 s | < 2,5 s: não atingida |
| Aluno | Interação simulada (INP auxiliar, pendente humana) | 22 ms | 29 ms | +7 ms | < 200 ms |
| Professor | LCP (CDP) | 2,52 s | 2,58 s | +0,05 s | < 2,5 s: não atingida |
| Professor | CLS | 0 | 0 | 0 | atingida |
| Professor | Tempo até tela utilizável | 2550 ms | 2611 ms | +61 ms | registrar |
| Professor | Bytes da 1ª carga | 300 KiB | 301 KiB | +2 KiB | registrar |
| Professor | Lighthouse Performance (3 execuções: 90, 90, 89) | 89 | **90** | +1 | > 90: **não atingida** (90 não é maior que 90) |
| Professor | LCP Lighthouse | 3,42 s | 3,22 s | -0,20 s | < 2,5 s: não atingida |
| Professor | Interação simulada | 17 ms | 18 ms | +1 ms | < 200 ms |
| Diretor | LCP (CDP) | 2,21 s | 2,24 s | +0,03 s | atingida |
| Diretor | CLS | 0 | 0 | 0 | atingida |
| Diretor | Tempo até tela utilizável | 2857 ms | 2693 ms | -164 ms | registrar |
| Diretor | Bytes da 1ª carga | 302 KiB | 302 KiB | -1 KiB | registrar |
| Diretor | Lighthouse Performance (3 execuções: 91, 90, 91) | 92 | **91** | -1 | > 90: atingida |
| Diretor | LCP Lighthouse | 2,78 s | 2,90 s | +0,12 s | < 2,5 s: não atingida |
| Diretor | Interação simulada | 16 ms | 18 ms | +2 ms | < 200 ms |
| Administrador | LCP (CDP) | 2,30 s | 2,23 s | -0,07 s | atingida |
| Administrador | CLS | 0 | 0 | 0 | atingida |
| Administrador | Tempo até tela utilizável | 2531 ms | 2523 ms | -8 ms | registrar |
| Administrador | Bytes da 1ª carga | 295 KiB | 285 KiB | -10 KiB | registrar |
| Administrador | Lighthouse Performance (3 execuções: 91, 93, 92) | 89 | **92** | +3 | > 90: atingida |
| Administrador | LCP Lighthouse | 3,05 s | 2,85 s | -0,20 s | < 2,5 s: não atingida |
| Administrador | Interação simulada | 17 ms | 18 ms | +1 ms | < 200 ms |

**Meta de Lighthouse maior que 90:** atingida no aluno (91), no diretor (91) e no administrador (92); **não atingida no professor (90)**. A medição não foi ajustada. Causa provável, a partir da execução de diagnóstico (`scripts\diag-lcp.mjs`): o LCP do Lighthouse fica entre 2,8 e 3,2 s em todos os perfis porque o maior elemento é o título da tela, que só aparece depois de uma cadeia em série: bundle inicial, `/api/auth/refresh`, `/api/configuracoes`, carga do chunk da tela e, por fim, a API do dashboard (no aluno o título "Olá, Gabriel" pinta em 2,75 s, logo após `/api/aluno/dashboard`). No professor a cadeia é a mais longa (LCP do Lighthouse de 3,22 s). Ação proposta, fora do escopo desta spec: iniciar a chamada do dashboard em paralelo com a de configurações (ou pré-carregar o chunk da rota após o refresh) e pintar o título com o nome já guardado na sessão enquanto a API responde. O LCP do CDP do aluno (2,78 s contra 2,34 s) também passa da meta de 2,5 s; como o "antes" é anterior aos blocos D, A e B, não dá para atribuir essa alta às SPEC-16 a 19, e a causa provável é a mesma cadeia, que ganhou a chamada de `/api/configuracoes`. Os bytes caíram no aluno (-84 KiB) e no administrador, e ficaram iguais nos demais.

**Peso (SPEC-18):** `public/` 87.801 → 149.301 bytes (as duas fontes `woff2` mudaram para `public/fonts/`); `src/assets/` 1.731.925 bytes no repositório, dos quais só 28.598 bytes vão para o `dist/nexo/assets` (antes todos os 1.723.774 bytes iam). Fontes no `dist`: 99.056 bytes em 5 arquivos → 61.500 bytes em 2 arquivos. Imagem usada em tela: `medalhinha` 20.815 → 4.220 bytes. Bundle inicial (build final): 501,82 kB brutos e 118,26 kB estimados transferidos (antes 694,73 kB e 134,71 kB); `styles` 143,03 kB brutos (antes 342,77 kB). O build respeita todos os orçamentos de `angular.json` (aviso e erro de `initial` em 543.373 e 592.770 bytes).

**Procedimento para repetir a medição.**
1. Build: `npm run build` em `nexo/` (saída em `nexo/dist/nexo`). Backend: JDK 25, `NEXO_JWT_SECRET` com 32 caracteres ou mais, `PORT=8081`, `.\mvnw.cmd spring-boot:run` em `backend/`. Usuários do seed: `admin`, `diretor`, `professor`, `aluno`, senha `123456`.
2. Servidor local: `node nexo-tunel-server.js nexo\dist\nexo 4310 http://localhost:8081` (serve o build com fallback de SPA e proxy de `/api` e `/ws`).
3. Chrome sem interface: `chrome.exe --headless=new --remote-debugging-port=9344 --remote-allow-origins=* --user-data-dir=<pasta nova> --no-first-run --no-default-browser-check`.
4. CDP: `node scripts\medir.mjs http://127.0.0.1:4310 9344 <saida> depois` com `NEXO_ALUNO`, `NEXO_PROFESSOR`, `NEXO_DIRETOR` e `NEXO_ADMIN` no formato `login:senha`. Emulação: 390x844, DPR 2, CPU 4x, latência 150 ms, 1,6 Mbps de descida e 750 kbps de subida, cache e service worker desligados.
5. Lighthouse: `$env:NODE_OPTIONS='--use-system-ca'; npx --yes lighthouse@12 http://127.0.0.1:4310/<tela> --port=9344 --disable-storage-reset --only-categories=performance --output=json` (o `lh-todos.ps1` faz os quatro perfis, três vezes, entrando antes com `login.mjs`).
6. Resumo: `node scripts\resumir.mjs <pasta>` e `node scripts\comparar.mjs`.
Tela por perfil: aluno `/dashboards`, professor `/professor-dashboard`, diretor `/diretor-dashboards`, administrador `/admin-dashboard`.

**Checklist de celular Android real (pendência humana).**
- [ ] Rodar Lighthouse remoto (`chrome://inspect`) em cada perfil e conferir o Performance (meta maior que 90) e o LCP (menor que 2,5 s).
- [ ] Medir o INP real (painel de desempenho, interações em menu, filtros e envio de mensagem); a interação simulada de 18 a 29 ms é só indicador auxiliar.
- [ ] Instalar o PWA, abrir offline e conferir que as telas mostram o último dado (conteúdo das matérias) e que as outras pedem rede com mensagem clara.
- [ ] Publicar um deploy de teste, manter o app aberto e conferir o aviso "nova versão disponível" e o botão "Atualizar agora".
- [ ] Conferir visualmente, em tela real, as telas de configurações, avaliação, evasão e dashboard (alvos de 44 px, sombras e ausência de animação de entrada) e o rótulo de "Reduzir movimento" do sistema.
- [ ] Decidir sobre as imagens órfãs e sobre os arquivos que faltam (`defaultUser.png`, `og-capa.png`).

## Animações (branch 31)
Spec `nexo-animacoes` (`.kiro/specs/nexo-animacoes`). Grupo 1 entregue: SPEC 19 (tokens e movimento reduzido), SPEC 13 (tempo certo) e a conciliação com a spec mobile anterior. Evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\grupo1\` e scripts em `...\scripts\animacoes\`.
### Decisões
- **Decisão 1 (ordem):** SPEC 19 e SPEC 13 primeiro; as demais em grupos de 2 a 4 SPECs por commit.
- **Decisão 2 (conflito com a spec mobile):** as animações novas prevalecem. O bloco de `nexo-tokens.scss` que aplicava `animation: none !important` até 768 px e o `hover` com `transform: none` foram removidos; ficam o `--nx-shadow-mobile` (sombra estática de 6 px) e os 44 px de alvo de toque. `mobile-css.spec.ts` foi reescrito: a entrada existe a 390 px com duração de token e `.sem-animacoes` e `prefers-reduced-motion` seguem desligando.
- **Decisão 7 (confirmada em 13/12/2026, antes marcada "a confirmar"):** transições de cor (`color`, `background-color`, `border-color`, `outline-color`) em hover e foco continuam permitidas, porque a troca de tema depende delas. `box-shadow` e propriedades de layout (`width`, `height`, `top`, `left`, `margin*`, `padding*`) não podem ser animadas.
### Tokens (`:root` de `styles/nexo-tokens.scss`, valem para todos os perfis)
| Token | Valor | Uso |
|---|---|---|
| `--nx-dur-feedback` | 40 ms | `:active` de botões |
| `--nx-dur-antecipacao` | 100 ms | recuo antes do movimento |
| `--nx-dur-fast` | 150 ms | hover, ícones, ações frequentes |
| `--nx-dur-base` | 250 ms | menu, modais, exagero, confirmação |
| `--nx-dur-slow` | 350 ms | entradas de tela, barras, elástico |
| `--nx-dur-loading` | 1200 ms | esqueleto (única duração acima de 500 ms) |
| `--nx-ease` / `--nx-ease-elastic` / `--nx-ease-out` | `cubic-bezier(0.2,0.8,0.2,1)` / `(0.34,1.56,0.64,1)` / `(0.16,1,0.3,1)` | easings |
| `--nx-dist-1/2/3` | 4 / 8 / 16 px | deslocamentos |
| `--nx-escala-pressionado` / `-exagero` / `-achatar-x` / `-achatar-y` | 0,97 / 1,25 / 1,05 / 0,92 | escalas |
| `--nx-atraso-item` / `-secundario` / `-entrada` / `-barra-item` | 40 / 60 / 150 / 25 ms | atrasos (`-entrada` e `-barra-item` foram acrescentados para trocar os atrasos literais de 0,15 s, 0,2 s e 25 ms) |
### Movimento reduzido
Uma regra global em `styles.scss` (`@media (prefers-reduced-motion: reduce)` em `*, *::before, *::after`) põe `transition-duration` e `animation-duration` em 0,01 ms, atrasos em 0 e uma iteração. `0.01ms` em vez de `0s` mantém `animationend` e `transitionend` disparando, o que a saída de modais (grupo 4) usa para remover o nó. `.sem-animacoes` ficou equivalente e agora cobre o próprio `html` (antes o seletor só alcançava os descendentes, e o `transition` do `html` seguia valendo). Também zeram `::view-transition-group/old/new(*)`. O esqueleto fica estático nos dois casos.
### Migração dos literais (SPEC 13)
Mapeamento aplicado a todo `transition` e `animation` de `styles.scss`, `nexo-tokens.scss`, `app.scss` e dos SCSS de 32 componentes (132 declarações):
| Antes | Depois |
|---|---|
| 0,15 s e 0,2 s (hover de cor, borda, opacidade, transform de card) | `var(--nx-dur-fast)` |
| 0,25 s, 0,28 s e 0,3 s (tema, menu, interruptor, alerta de login) | `var(--nx-dur-base)` |
| 0,4 s (`nx-pop`), 0,45 s, 0,5 s (`nx-rise` das colunas e de `meus-niveis-notas`), 0,55 s (`.login-form`), 0,6 s (`nx-draw`) | `var(--nx-dur-slow)` |
| atraso 0,15 s e 0,2 s | `var(--nx-atraso-entrada)`; `25ms * i` vira `var(--nx-atraso-barra-item)`; `70ms * i` das colunas vira `var(--nx-atraso-item)` (40 ms; o limite de 250 ms entra no grupo 5) |
| `ease`, `cubic-bezier(...)` | `var(--nx-ease)` |
| esqueleto 1,2 s | `var(--nx-dur-loading)` (o `ease-in-out` fica, exceção) |
Removido de `transition` por ser layout ou sombra: `box-shadow` (cards em `nexo-tokens.scss`, `login`, `meus-niveis-notas`), `width` e `height` de barras de dados (`dashboards`, `dashboard-professor`, `monitoramento-docente`, `relatorios-diretor`, `perfil-base`; as barras com `nx-draw` seguem animando por `scaleX`) e `gap` (`disciplina-detalhe`). `all` virou a lista `background-color, border-color, color, transform, opacity`. `background` virou `background-color`. Efeito visível: a sombra dos cards passa a trocar no hover sem transição (a camada de sombra por `opacity` entra no grupo 4).
**Bootstrap:** `styles/bootstrap-enxuto.scss` define `$transition-base`, `$transition-fade`, `$btn-transition`, `$input-transition`, `$form-select-transition` e `$form-range-thumb-transition` com tokens e sem `box-shadow`, e põe `none` em `$transition-collapse`, `$transition-collapse-width`, `$form-switch-transition`, `$progress-bar-transition` e `$form-floating-transition` (`none`, não `null`: o `!default` do Bootstrap trata `null` como não definido e sobrescreve). No CSS gerado não sobra `transition` com duração literal. Fica a animação `progress-bar-stripes` (1 s linear) do Bootstrap, de classe que o Nexo não usa.
**Exceções (`core/animacao-excecoes.ts`, com motivo):** `esqueleto-brilho`, `catalogo-girando`, `desafios-girando`, `conta-girando`, `girar` (spinners), `pulsar` (gravação do chat) e `conn-pulso` (conexão do chat).
**Pendência registrada para o grupo 4:** `.main-content` (`styles.scss`) e o contêiner de `app.scss` ainda animam `margin-left`, `width` e `max-width` (recuo da barra lateral, agora com tokens). O teste `animacao-tokens.spec.ts` lista essa única exceção em `PENDENTE_GRUPO_4`; a tarefa 4.1 troca por `transform` e `opacity` e apaga a lista.
### Testes e build (grupo 1)
- `core/animacao-tokens.spec.ts` (novo): sem duração, atraso ou easing literal fora dos tokens e das exceções; sem layout nem `box-shadow` em `transition`; `@keyframes` só com `transform`, `opacity`, `filter` (e `background-position` no esqueleto); escala de 150, 250 e 350 ms e nada acima de 500 ms fora do loading; regra de movimento reduzido e `.sem-animacoes`.
- `core/mobile-css.spec.ts` reescrito (Decisão 2).
- `npm run test:ci`: 32 arquivos e 207 testes passando. `npm run build`: sem aviso; bundle inicial 503,73 kB brutos (501,82 kB antes) e `styles` 143,12 kB (143,03 kB antes); budgets de `angular.json` inalterados (não houve aumento).
### Verificação no Chrome sem interface (grupo 1)
Scripts: `lib-anim.mjs`, `anim-getanimations.mjs`, `anim-reduzido.mjs`, `anim-fps.mjs`. Telas: login, menu, Meus Conteúdos (professor), Catálogo (diretor), chat e configurações (aluno); 390x844 e 1280x800; tema claro e escuro.
- **getAnimations:** 24 combinações OK, 122 animações vistas, só `transform`, `opacity`, `visibility`, cores de pintura e `background-position` (esqueleto). Durações vistas: 150, 250 e 350 ms, mais 1200 ms (esqueleto) e 1000 ms (pulso de conexão do chat). Transições computadas de layout: só as 2 pendentes do grupo 4 (`margin-left` e `width` em `main.main-content`).
- **Movimento reduzido:** 48 de 48 OK (24 com `prefers-reduced-motion` emulado e 24 com `.sem-animacoes`): duração computada máxima de 0,01 ms, atraso zero, nenhuma animação em curso, esqueleto sem animação.
- **FPS (390 px, CPU 4x, rolagem de 5 s):** Catálogo 60,3 fps, pior quadro 17,3 ms, 0 long tasks; chat 60,2 fps, 0 long tasks (a tela do aluno no seed não tem rolagem, então mediu só a pintura).
- **Resultado por SPEC:** SPEC 19 OK; SPEC 13 OK (com a pendência do grupo 4 acima).

### Grupo 2: resposta rápida (SPEC 6), achatar e esticar (SPEC 20) e origem do toque (SPEC 3)
Evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\grupo2\`.
**Feedback imediato e achatar (`styles/movimento.scss`).** `button`, `.btn`, `.gradient-btn` e `[role='button']` habilitados escurecem (`opacity: 0.9`) e encolhem (`scale: var(--nx-escala-pressionado)`, 0,97) em `--nx-dur-feedback` (40 ms). `.nx-achatar` (e, pelo mesmo seletor, `.gradient-btn`, `.btn-gradient`, `.btn-enviar` e `.custom-switch`) aplica `scale: 1,05 0,92` ao pressionar e volta em `--nx-dur-base`. A escala só vale fora de movimento reduzido e de `.sem-animacoes`; o escurecimento vale sempre.
- **Decisão (propriedade `scale`, não `transform: scale()`):** o design previa uma regra `transform` única. Vários componentes já definem `transform` no hover (`translateY` nos cards e botões), com mais especificidade, e a regra global seria sobrescrita justamente no clique. A propriedade `scale` compõe com o `transform` deles sem conflito. A volta é suave só onde o componente não declara `transition` própria; nos outros ela é imediata (dentro da meta).
- **Decisão (`[data-pressionado]`):** `:active` por toque não chegou no primeiro quadro no Chrome sem interface (ficou ativo só depois do toque) e o Safari do iPhone exige ouvinte de toque. `core/feedback-toque.ts` liga `data-pressionado` no `pointerdown` de toque (mantido por pelo menos 90 ms) e o CSS o trata como `:active`. O mouse fica de fora (o `:active` já é imediato). Instalado uma vez no construtor do `App`.
- **Decisão (cards e selos):** o achatar completo ficou nas ações (botões e interruptores). Cards inteiros recebem só o feedback genérico quando são `[role=button]`; esticar um card de 800 px em 5% moveria a borda 40 px. Selos (`badge-compliance`) não são tocáveis, então não têm `:active`.
**Estado otimista (`core/acao-otimista.ts`).** `executarOtimista` recebe `aplicar` e `reverter` (funções sobre o signal) e a chamada `Observable` (o projeto usa RxJS, não `Promise`). Cada chamada tem o seu `reverter`, então duas seguidas não se atropelam. Usado em:
- **Catálogo (Publicar e Despublicar):** o selo "No ar" e o botão mudam no toque, o contador da matéria também; `aria-busy` no botão; se o servidor recusar, o conteúdo volta ao estado de antes e a mensagem aparece em `role="alert"` (a mensagem do servidor quando existe, senão "Não foi possível alterar o conteúdo. Ele voltou ao estado de antes.").
- **Interruptores de configuração (`settings-store.ts`):** a mudança já era imediata e a gravação (PATCH) é adiada em 600 ms. Agora o store guarda o valor da seção antes da primeira mudança não confirmada e, se o PATCH falhar, só aquela seção volta ao valor guardado; o erro vai para `erroSalvarConfiguracao` (um signal único para os quatro perfis, mostrado em `role="alert"` em `configuracoes.html`). Antes a falha só ia para `console.warn` e a tela ficava com o valor que o servidor não tinha.
- **Não otimista, de propósito:** salvar e enviar. "Tirar do ar/Colocar no ar" de Meus Conteúdos ficou como estava (fora da lista da tarefa).
**Loading imediato.** Meus Conteúdos (Publicar agora e Salvar alterações), chat (enviar anexos), desafio (enviar respostas), login (Entrar, Enviar link, Redefinir senha) e Trocar senha já entravam em `salvando`, `enviando` ou `carregando` no mesmo clique, com botão desabilitado e texto trocado; o texto digitado fica no erro. Acrescentado `[attr.aria-busy]` nos oito botões. Mensagem de texto do chat vai por WebSocket e aparece no eco do servidor; o feedback do botão é o `:active`. Formulários de configuração: não há botão de salvar (só interruptores e campos com gravação automática).
**Ripple (`core/nx-ripple.ts`).** Diretiva `[nxRipple]` e função pura `origemDoToque`. Cria um `<span class="nx-ripple">` no `pointerdown` com `--x`, `--y` e `--tam` (diâmetro que cobre o canto mais distante), anima `transform` e `opacity` em `--nx-dur-base` e remove no `animationend` (rede de segurança de 800 ms). Com movimento reduzido ou `.sem-animacoes` não cria o `<span>` e o item escurece por `filter: brightness(0.94)`. Aplicada em: cartões de Alertas (`alert-card`, divergência "lista de notificações": a tela de notificações não existe e o equivalente é a lista de Alertas do diretor), contatos e mensagens do chat, matérias e linhas de conteúdo do Catálogo, linhas de Meus Conteúdos, botão de publicar do formulário, cartões de Matérias e botões de tópico de `disciplina-detalhe`. Os demais `.btn` e `.gradient-btn` ficam com o feedback global (cerca de 140 botões em templates; o design previa isso).
### Testes e build (grupo 2)
- Novos: `core/nx-ripple.spec.ts` (origem em cantos diferentes, diâmetro, criação, remoção, sem `<span>` com `.sem-animacoes`), `core/acao-otimista.spec.ts` (sucesso, falha com reversão, duas chamadas seguidas, callbacks), `core/feedback-toque.spec.ts`, `core/movimento-css.spec.ts` (`:active` com tokens, achatar sem propriedade proibida, onda só com `transform` e `opacity`) e três casos no `catalogo.spec.ts` (mudança antes da resposta com `aria-busy`, reversão com `role="alert"`, sucesso com `role="status"`).
- `npm run test:ci`: 36 arquivos e 227 testes passando. `npm run build`: sem aviso; bundle inicial 506,37 kB brutos (503,73 kB no grupo 1) e `styles` 144,29 kB (143,12 kB); budgets de `angular.json` inalterados.
### Verificação no Chrome sem interface (grupo 2)
Scripts: `anim-feedback40.mjs`, `anim-interruptor.mjs` (e os três do grupo 1). Medida do primeiro feedback: da hora do `pointerdown` (`event.timeStamp`) até o primeiro `requestAnimationFrame` em que `scale`, `opacity` ou `transform` computados diferem do estado de repouso; o toque é cancelado (`touchCancel` ou soltar fora do botão) para não confirmar a ação. Cinco amostras por alvo, 390 px com toque e 1280 px com mouse, tema claro e escuro, em quatro botões (Entrar do login, Publicar do Catálogo, Editar perfil das configurações, Novo conteúdo de Meus Conteúdos).
- **Primeiro feedback:** mouse a 1280 px, máximo 16,8 ms (mediana de 7 a 14 ms); toque a 390 px, máximo 33,9 ms (mediana de 7 a 27 ms). 16 de 16 combinações dentro da meta de 40 ms. A medida inclui o intervalo até o quadro, de cerca de 16,7 ms, então o valor é um teto do que o usuário vê. Antes de `data-pressionado`, o mesmo teste com toque não achava mudança de estilo em 500 ms.
- **Ripple (390 px):** onda criada no `pointerdown`, animação `nx-ripple` de 250 ms só com `transform` e `opacity`, nenhuma onda restante 400 ms depois.
- **Movimento reduzido:** com `prefers-reduced-motion` emulado, `scale` computado é `none`, `opacity` 0,9 (escurece), nenhuma onda, transição de 0,01 ms.
- **Publicar com rede lenta (1,5 s de latência):** o selo mudou em 12,6 ms, o botão ficou com `aria-busy="true"` durante a espera, o resultado final foi o novo estado e o estado original foi restaurado depois. **Com falha simulada (offline):** o selo mudou em 12,6 ms, voltou para "No ar" e o erro "Não foi possível alterar o conteúdo. Ele voltou ao estado de antes." apareceu em `role="alert"`.
- **Interruptor de configuração com falha simulada:** o primeiro interruptor passou de desligado para ligado no toque e voltou a desligado depois da falha do PATCH, com o alerta em português e o tema intacto.
- **getAnimations (24 combinações de tela, viewport e tema):** 24 OK; **movimento reduzido:** 48 de 48 OK; **FPS a 390 px com CPU 4x:** Catálogo 60,3 fps e chat 60,3 fps, sem long tasks.
- **Resultado por SPEC:** SPEC 6 OK; SPEC 20 OK nas ações e interruptores (cards e selos: ver decisão acima); SPEC 3 OK.
### Grupo 3: exagero (SPEC 2), efeito elástico (SPEC 5) e destaque do diferente (SPEC 12)
**Exagero (`core/nx-exagero.ts`, `styles/movimento.scss`).** A diretiva `[nxExagero]="valor"` liga a classe `.nx-exagero` quando o valor muda (a primeira leitura não anima), tira e recoloca a classe com um reflow para reiniciar a animação em mudanças seguidas e a retira no `animationend`. `@keyframes nx-exagero` anima só `transform` (`scale(1)` → `scale(var(--nx-escala-exagero))` a 40% → `scale(1)`) em `--nx-dur-base` (250 ms) com `--nx-ease-out`. Sem animação com `prefers-reduced-motion` ou `.sem-animacoes` (a diretiva nem liga a classe). Aplicada ao selo de estado do Publicar e Despublicar, ao selo `N/M no ar` das matérias, ao `btn-concluir` e ao `priority-tag` de Alertas. Divergências: curtir, favoritar e selo de notificação não existem (ver tabela do `requirements.md`).
**Efeito elástico.** `.nx-elastico` usa `transition: transform var(--nx-dur-slow) var(--nx-ease-elastic)` (350 ms; overshoot de cerca de 10%): como é `transition`, parte do valor atual a cada toque e não enfileira. Aplicado ao ícone do selo de estado (encolhe em "Fora do ar", volta com overshoot), ao botão interno do `.custom-switch` (`settings-base.scss`, `::before`), ao ícone do tema do login (recua ao pressionar) e ao ícone do tema ativo em `menu-usuario`. O `config-switch.ts` ganhou `role="switch"` e `aria-checked`. A troca de cores de página (`trocando-tema`) não mudou.
**Destaque do diferente.** `.nx-destaque` (barra lateral de 4 px por `transform: scaleY` e `opacity`) e escala `--nx-escala-destaque` (1,02, novo token) só valem com `aria-current`. Ligado ao item ativo do menu (`ariaCurrentWhenActive="page"`), à matéria selecionada do Catálogo (`.selecionada[aria-current]`), ao cartão do leitor de `disciplina-detalhe` e à linha em edição de Meus Conteúdos (essas duas sem escala, `.nx-destaque-fixo`, porque são largas). Um único `aria-current` por grupo. Decisão: a elevação por camada de sombra do critério 14.1 entra no grupo 4 (SPEC 16). Meus Conteúdos usa `<select>` para a matéria, então a matéria selecionada ali é NÃO APLICÁVEL; destaque recomendado e badge "novo": NÃO APLICÁVEL.
### Testes e build (grupo 3)
- Novos: `core/nx-exagero.spec.ts` (sem animar na primeira leitura, anima na mudança, três mudanças seguidas sem classe presa, `.sem-animacoes`, CSS do exagero com `transform` e tokens, elástico, `role="switch"`, destaque), um caso em `catalogo.spec.ts` (um só `.selecionada[aria-current]`) e um em `menu.spec.ts` (um só `aria-current="page"`).
- `npm run test:ci`: 37 arquivos e 237 testes passando. `npm run build`: bundle inicial 507,63 kB brutos (506,37 kB no grupo 2); budgets inalterados.
### Verificação no Chrome sem interface (grupo 3)
Rodada em 13/12/2026 com o backend (porta 8081) e o build servido na 4310; script `anim-grupos34.mjs`, evidências em `...\animacoes\grupo3\` (`verificacao-34.json` e capturas). 390x844 e 1280x800, tema claro e escuro.
- **Publicar e Despublicar 3x seguidas (Catálogo, diretor):** o selo mudou em até 60 ms de cada toque (estado otimista), a classe `.nx-exagero` foi retirada ao fim de cada animação e `getAnimations()` zerou em 289 a 325 ms; o resultado final foi o contrário do inicial e o 4º toque restaurou o estado original. 4 de 4 combinações OK. Animações vistas: `nx-exagero`, `transform`, `scale`, `opacity` e cores de borda.
- **Interruptor de configurações, 6 toques (ligar e desligar 3x):** o `checked` alternou a cada toque, terminou no valor inicial e `getAnimations()` zerou dentro de 800 ms. 4 de 4 OK.
- **`.selecionada[aria-current]`:** ao trocar de matéria 4 vezes, sempre 1 item com `aria-current`, 1 com `.selecionada` e 1 em `.lista-materias`. 4 de 4 OK.
- **Resultado por SPEC:** SPEC 2, SPEC 5 e SPEC 12 OK (teste de unidade e Chrome).
### Grupo 4: entradas e saídas (SPEC 9), interrupção (SPEC 14) e profundidade (SPEC 16)
**Menu lateral (4.1).** `app-menu` já deslizava por `transform`; ganhou `opacity` (0 fechado, 1 aberto) em `--nx-dur-base`, nos dois sentidos (`visibility` acompanha, para a barra fechada sair do foco). O recuo do conteúdo (`margin-left`, `width`, `max-width` de `.main-content` em `styles.scss` e `app.scss`) deixou de ser animado. **Mudança de visual no desktop:** ao abrir ou fechar a barra, o conteúdo passa para a nova largura de uma vez, em vez de deslizar; é o preço de não forçar reflow a cada quadro. A transição de `background-color` (troca de tema) ficou. A exceção `PENDENTE_GRUPO_4` saiu do `animacao-tokens.spec.ts`. O estado continua em `menuAberto()` (signal), sem temporizadores.
**Entradas e saídas (4.2).** `movimento.scss` ganhou `nx-modal-entra`, `nx-modal-sai`, `nx-fundo-entra`, `nx-fundo-sai` e `nx-detalhe-entra`. Elas animam só `opacity` e as propriedades individuais `translate` e `scale` (compõem com o `transform: translate(-50%, -50%)` do `.apagar-janela`), em `--nx-dur-base` (250 ms; `--nx-dur-slow` na entrada de detalhe). Ligadas com `animate.enter` e `animate.leave` do Angular 21: o nó fica no DOM até a saída acabar. Aplicadas a: `apagar-janela` e `apagar-fundo` (chat), `detalhe-overlay` e `detalhe-modal` (avaliações, inscrições, gestão de evasão), `aviso-versao` (dois estados), mensagens de sucesso e erro do Catálogo, `dropdown-panel` de `menu-usuario` e o cartão do leitor de `disciplina-detalhe` (entrada). Movimento reduzido e `.sem-animacoes` zeram a duração (regra global). Divergências: toast não existe (nenhum componente criado); `dropdown-menu-custom` só existe como seletor; o timeout de 600 ms não foi implementado porque quem decide a remoção é o Angular.
**Profundidade (4.3).** `.nx-camada-sombra` e a lista de seletores de cards (`.metric-card`, `.stat-card`, `.quick-card`, `.student-row-card`, `.card-custom`, `.content-card`, `.main-card`), botões (`.btn`, `.gradient-btn`, `.btn-gradient`) e `.aviso-versao` ganham um `::after` com a sombra grande, que só muda de `opacity` (0 → 0,5 no hover com mouse → 1 ao pressionar ou focar). Ao pressionar, `[data-pressionado]` ou `:focus-visible` o elemento sobe `--nx-dist-1` (4 px) pela propriedade `translate`; sem efeito em movimento reduzido. O `box-shadow` do hover dos cards saiu de `nexo-tokens.scss` (a transição já tinha saído no grupo 1); `--nx-shadow-mobile` segue como sombra estática do mobile. O menu aberto tem `div.menu-camada-sombra` (decorativa) que aparece por `opacity` com `.menu-aberto`, só a partir de 768 px. Todo modal tem fundo escurecido que entra e sai por `opacity`.
**Interrupção (4.4).** Revisão: menu, interruptores, destaque, exagero, elástico e camada de sombra são `transition` ou classe por `signal`, que partem do valor computado; não há temporizador em cadeia (os `setTimeout` do projeto só limpam mensagens e fazem debounce). `anim-interrupcao.mjs` criado (3 toques no menu, navegação no meio da transição, 5 toques no interruptor, `getAnimations().length === 0` em até 600 ms) e **não executado**.
### Testes e build (grupo 4)
- Novo `core/entradas-saidas.spec.ts` (14 testes): `.main-content` sem margin e width em `transition`; barra com `transform` e `opacity`; nenhum `transition` com `box-shadow`; sete templates com `animate.enter` e `animate.leave`; keyframes de entrada e saída sem propriedade de layout; camada de sombra por `opacity`; `App.alternarMenu` três vezes termina no estado do último toque. O `animacao-tokens.spec.ts` agora não admite exceção de layout.
- `npm run test:ci`: 38 arquivos e 251 testes passando. `npm run build`: sem aviso; bundle inicial 516,22 kB brutos (507,63 kB no grupo 3; o aumento vem do código de `animate.enter` e `animate.leave` do Angular e do CSS novo), `styles` 148,60 kB; budgets do `angular.json` inalterados (aviso em 543,37 kB).
### Verificação no Chrome sem interface (grupo 4)
Rodada em 13/12/2026 (`anim-interrupcao.mjs grupo4` e `anim-grupos34.mjs`); evidências em `...\animacoes\grupo4\` (`interrupcao.json`, `verificacao-34.json`, capturas). 390 e 1280 px, claro e escuro.
- **Interrupção (SPEC 14):** 3 toques rápidos no menu terminam no estado do último toque, navegação no meio da transição e 5 toques no interruptor terminam no estado esperado; 4 de 4 OK. A primeira execução deu FALHOU por defeito do script: `getAnimations()` inclui animações `finished` com `fill-mode` (as de entrada `nx-rise` e `nx-draw`), então a contagem nunca chegava a zero. O script agora conta só as não terminadas e as de loop infinito ficam fora. Nenhum código de aplicação mudou.
- **Menu abrir e fechar:** muda `menu-aberto` e para em 300 ms ou menos; só `transform` e `opacity` animam. 4 de 4 OK.
- **`transition-property`:** varredura de todos os elementos e dos pseudo-elementos `::before` e `::after` no Catálogo, nas configurações e no painel do aluno: nenhum `box-shadow`, `all` nem propriedade de layout com duração acima de 0,1 ms. 12 de 12 OK.
- **`animate.leave` (painel do menu do usuário) com `.sem-animacoes` e com `prefers-reduced-motion`:** o nó sai do DOM em até 28 ms (polling de 15 ms) nos dois modos, contra cerca de 300 ms no modo normal; três toques seguidos deixam um painel só e o fechamento final não deixa nó para trás. 12 de 12 OK. O risco registrado não se confirmou: a duração de 0,01 ms mantém o `animationend`.
- **Elevação em `:focus-visible` (Tab real até "Editar perfil"):** `translate` computado `0px -4px` e `::after` com `opacity` 1; o anel de foco (`box-shadow` estático de 3 px) continua visível e `transition-property` sem `box-shadow`. Com movimento reduzido o `translate` fica `none`. 8 de 8 OK.
- **Não coberto:** a saída de `apagar-janela` (chat), `detalhe-modal` e `aviso-versao` não foi exercitada; o painel do menu do usuário usa o mesmo `animate.leave` e as mesmas classes.
- **Resultado por SPEC:** SPEC 9, SPEC 14 e SPEC 16 OK (teste de unidade, de CSS e Chrome).
### Grupo 5: escalonamento (SPEC 4), movimento em curva (SPEC 11) e ação secundária (SPEC 15)
**Escalonamento (5.1).** `.nx-entrada` (`styles/movimento.scss`) sobe 8 px (`translate`) e aparece (`opacity`) em `--nx-dur-base` (250 ms), com `animation-delay: min(calc(var(--i, 0) * var(--nx-atraso-item)), var(--nx-atraso-limite))`. O token novo `--nx-atraso-limite` vale 250 ms, então a lista inteira termina em 500 ms. O índice vem do template (`[style.--i]="$index"`). Aplicado a: matérias e linhas de conteúdo do Catálogo, linhas de Meus Conteúdos, cartões de Alertas, pedidos e inscrições (`inscricoes`) e bolhas do chat. A regra das colunas da grade (`.row > [class*='col']`, `nx-rise`) passou a usar o mesmo atraso: o `nth-child` agora só define `--i` (colunas 2 a 8) e o template de `materias` e `disciplina-detalhe` sobrescreve `--i` com o índice real. Antes eram 40 ms por coluna sem teto (a oitava esperava 280 ms); agora o teto é 250 ms.
- **Decisão (`backwards`, não `both`):** a entrada só segura o estado inicial durante o atraso e solta `translate` e `opacity` no fim. Com `both` a animação travaria o `translate` e a elevação ao pressionar (grupo 4) deixaria de funcionar nos cartões. Verificado: depois da entrada `translate` é `none` e `opacity` é 1.
- **Decisão (`track` por id):** Catálogo, Meus Conteúdos, Alertas e inscrições já usam `@for` com `track` por id (ou título), então um nó já exibido não é recriado e não reanima; "Carregar mais" cria só os nós novos. As colunas de `materias` e `disciplina-detalhe` seguem em `*ngFor` sem `trackBy`, como antes.
- **Decisão (chat):** as bolhas ganham `.nx-entrada` sem `--i`, porque a mensagem enviada não pode esperar atraso. Os contatos usam rolagem virtual (as linhas são recriadas ao rolar) e **não** animam, só têm o ripple.
**Movimento em curva (5.2).** `@keyframes nx-curva` anima `translate` em X e Y (−16 px e 8 px, tokens `--nx-dist-3` e `--nx-dist-2`) e `scale` de 0,96 a 1, com `opacity`. Usado na entrada dos itens do menu e na do cartão de detalhe do leitor (`.nx-detalhe-entra`, que antes usava `nx-entra`); `--nx-dur-base` e `--nx-dur-slow`, `--nx-ease-out`. Divergências: botão flutuante não existe e arrastar e soltar não existe (NÃO APLICÁVEL).
**Ação secundária (5.3).** Ao abrir o menu (`.app-layout.menu-aberto`), cada item entra com `nx-curva` atrasado em `--nx-atraso-secundario` (60 ms) depois do painel; fechar o menu retira a classe e cancela a animação. O ícone do selo (`.nx-exagero > .nx-elastico`) segue a escala do selo 60 ms depois, em `nx-segue` (`scale` até 1,1, 150 ms), então o selo todo chega ao pico antes do ícone. Divergência: arrastar card não existe (NÃO APLICÁVEL).
### Testes e build (grupo 5)
- Novo `core/escalonamento.spec.ts` (9 testes: atraso por `--i` com teto, keyframes sem layout, colunas da grade, classes e `[style.--i]` nos templates, chat sem `--i`, `nx-curva` em dois eixos, atraso secundário entre 50 e 80 ms, `nx-segue` só com `scale`) e um caso novo em `catalogo.spec.ts` ("Carregar mais" mantém os nós já exibidos e anima só os novos). `entradas-saidas.spec.ts` passou a esperar `nx-curva` no detalhe.
- `npm run test:ci`: 39 arquivos e 261 testes passando. `npm run build`: sem aviso; bundle inicial 516,76 kB brutos (516,22 kB no grupo 4) e `styles` 149,12 kB (148,60 kB); budgets inalterados.
### Verificação no Chrome sem interface (grupo 5)
Scripts: `anim-stagger.mjs` (novo), `anim-getanimations.mjs`, `anim-reduzido.mjs`, `anim-fps.mjs`. Evidências em `...\animacoes\grupo5\`. 390 e 1280 px, claro e escuro.
- **Escalonamento:** Meus Conteúdos (professor), Catálogo e Alertas (diretor): 12 de 12 OK. Meus Conteúdos e Catálogo com 5 linhas: 410 ms do início da primeira ao fim da última (atraso máximo 160 ms); Alertas com 2 cartões: 290 ms. Depois da entrada, `translate: none` e `opacity: 1`. Uma primeira rodada mediu 543 ms no Catálogo a 390 px porque misturava matérias e conteúdos (duas respostas da API); o script agora mede cada lista sozinha.
- **Menu (aluno):** 8 de 8 OK. Ao abrir, uma animação `nx-curva` por item (6 de 6), atraso de 60 ms e 250 ms de duração; com `prefers-reduced-motion` a duração computada é 0,01 ms e o atraso é 0.
- **getAnimations:** 24 combinações, 0 reprovadas; **movimento reduzido:** 48 de 48 OK.
- **FPS a 390 px, CPU 4x, rolagem de 5 s:** Catálogo 60,2 fps (pior quadro 17,2 ms), chat 60,2 fps, 0 long tasks.
- **Não medido:** "Carregar mais" no Chrome, porque o seed não tem mais de 20 conteúdos numa matéria; fica coberto pelo teste de componente (nós mantidos, só os novos com `nx-entrada`).
- **Resultado por SPEC:** SPEC 4, SPEC 11 e SPEC 15 OK.
### Grupo 6: antecipação (SPEC 7), continuidade entre telas (SPEC 10) e confirmação de ações raras (SPEC 17)
**Antecipação (6.1).** Ao abrir o menu, `App.alternarMenu` liga `menuAbrindo` (classe `.menu-abrindo` no `.app-layout`) no mesmo toque em que `menuAberto` muda: a abertura não espera. A classe faz o painel recuar `--nx-dist-1` (4 px, só `translate`) por `--nx-dur-antecipacao` (100 ms) em `@keyframes nx-antecipa` e sai no `animationend` (sem temporizador), ao fechar, ou nem entra com movimento reduzido ou `.sem-animacoes`. No Catálogo, o item movido pelas setas Subir e Descer recebe `.nx-antecipa-item` com `--dir` (recuo no sentido contrário ao movimento, 100 ms); a ordem muda no mesmo toque. Como a linha já tem a animação de entrada (`nx-entrada`), a regra `.nx-entrada.nx-antecipa-item` mantém as duas na lista de animações: a entrada não reinicia quando a classe sai. NÃO APLICÁVEL: arrastar card, puxar para atualizar e deslizar entre abas (não existem).
**Continuidade (6.2).** `app.config.ts` ganhou `withViewTransitions` (com `onViewTransitionCreated` que pula a transição com movimento reduzido) e `withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })`. `core/transicao-visual.ts` (`TransicaoVisual`) guarda, em signals, a matéria e o conteúdo que levam `view-transition-name`, de modo que só um elemento por vez tem cada nome: o cartão de Minhas Matérias leva `materia-<id>` ao ser clicado e a tela `disciplina-detalhe` leva o mesmo nome no `.page-content`; o cartão do conteúdo leva `conteudo-<id>` e o leitor (`.reading-card`) leva o mesmo nome. Abrir e voltar do conteúdo ficam dentro de `document.startViewTransition` (`executar`, com `ApplicationRef.tick()` dentro do callback porque não há zone.js) e usam `--nx-dur-fast` (classe `html.vt-rapida` enquanto dura). Sem suporte do navegador ou com movimento reduzido, só troca o estado. As transições usam `--nx-dur-slow` e `--nx-ease`; a raiz da página não anima `width` e `height` nem `mix-blend-mode` (a tela antiga fica parada e a nova entra por `opacity`, `nx-vt-entra`).
- **Decisão (nome no `.page-content`, não no cabeçalho):** o cabeçalho da disciplina só aparece depois da resposta da API (antes há um esqueleto). Com o nome no cabeçalho, o instantâneo novo não o achava e a transição virava só um fade. A seção existe desde o primeiro quadro, então o cartão vira a página. **Limite:** na volta, os cartões de Minhas Matérias também só aparecem depois da API; a transição da volta é um fade sem salto (rolagem restaurada), não um morph de volta ao cartão.
- **Exceção registrada (grupos nomeados):** o navegador anima o grupo do elemento compartilhado (`-ua-view-transition-group-anim-materia-<id>` e `conteudo-<id>`) em `width`, `height` e `transform`, e o fade dos instantâneos com `mix-blend-mode`. Isso é pseudo-elemento do navegador, sem reflow da página; o verificador (`lib-anim.mjs`) trata só esses nomes como exceção e continua reprovando a raiz.
- Divergências: "card do Catálogo para detalhe" (o Catálogo não tem tela de detalhe; o equivalente é Minhas Matérias para a disciplina) e "notificação para tela" (NÃO APLICÁVEL, não existe tela de notificações). "Imagem de conteúdo": os conteúdos não têm imagem.
**Confirmação e velocidade por frequência (6.3).** `core/confirmacao/` (`app-confirmacao`, standalone, OnPush): `role="alertdialog"` com `aria-modal`, título e texto ligados por `aria-labelledby` e `aria-describedby`, foco inicial em Cancelar, foco preso entre os dois botões (Tab e Shift+Tab), Esc e clique no fundo cancelam, e o foco volta ao botão que abriu (`retornoFoco`). Entrada em `--nx-dur-slow` (`.nx-confirmacao-entra`), saída `nx-modal-sai`, fundo por `opacity`; botões de 44 px. Usado em **Despublicar** no Catálogo: o toque só abre a confirmação (nada muda); confirmar despublica com o estado otimista do grupo 2; **Publicar** continua direto. O `apagar-janela` do chat ficou como estava (o padrão visual foi reaproveitado, o componente não). Ações frequentes usam `--nx-dur-fast`: abrir e voltar do conteúdo (transição `vt-rapida`) e a bolha do chat (`.bolha-wrap.nx-entrada`).
### Testes e build (grupo 6)
- Novo `core/continuidade-confirmacao.spec.ts` (15 testes): menu abre no mesmo toque com a classe de recuo e a perde no `animationend` ou ao fechar, sem a classe com movimento reduzido; `withViewTransitions` e restauração de rolagem no `app.config.ts`; nomes de transição únicos nos templates; CSS das transições com tokens e só sem movimento reduzido; `TransicaoVisual.executar` sem suporte, com movimento reduzido e com suporte (`vt-rapida` ligada e retirada); confirmação (papel, foco inicial, cancelar, Esc, fundo, confirmar, foco preso, foco devolvido). `catalogo.spec.ts`: despublicar passa pela confirmação (3 testes antigos ajustados), cancelar mantém o estado e devolve o foco, publicar é direto, e a antecipação das setas muda a ordem no mesmo toque.
- `npm run test:ci`: 40 arquivos e 279 testes passando. `npm run build`: sem aviso; bundle inicial 519,98 kB brutos (516,76 kB no grupo 5) e `styles` 150,63 kB (149,12 kB); budgets inalterados.
### Verificação no Chrome sem interface (grupo 6)
Script `anim-continuidade.mjs` (novo) e os de sempre; evidências em `...\animacoes\grupo6\`. 390 e 1280 px, claro e escuro.
- **Abrir matéria e voltar (aluno):** 10 de 10 OK. Ida: uma View Transition com `materia-1` no DOM antigo e no novo, cerca de 400 ms; volta: fade de cerca de 480 ms, rolagem igual à de antes (sem salto) e nenhum erro no console. Os nomes são únicos em todos os instantâneos. Os modos: normal, **sem suporte** (`document.startViewTransition` removido: navega sem transição, sem erro), `prefers-reduced-motion` emulado e `.sem-animacoes` (transições de 9 a 23 ms).
- **Conteúdo (abrir e voltar):** 4 de 4 OK. `vt-rapida` ligada durante a transição e retirada depois; `conteudo-<id>` único no DOM antigo e no novo; 222 ms ao abrir e 239 ms ao voltar.
- **Antecipação do menu:** 6 de 6 OK. `menu-aberto` e `menu-abrindo` no mesmo toque, uma animação `nx-antecipa` de 100 ms só com `translate`, a classe sai em cerca de 100 ms; com movimento reduzido a classe nem entra.
- **Despublicar com confirmação (diretor):** 4 de 4 OK. O toque abre o diálogo sem mudar o selo ("No ar"); o foco entra em Cancelar e fica preso (3 Tab seguidos); Cancelar e Esc mantêm "No ar" e fecham o diálogo, e o foco volta ao botão; Confirmar passa para "Fora do ar"; Publicar, direto, restaura o estado original.
- **getAnimations:** 24 combinações, 0 reprovadas. Uma primeira rodada reprovou 24: o navegador anima a raiz da View Transition em `width`, `height` e `mix-blend-mode`. Corrigido no CSS (raiz sem animação de grupo, tela nova por `opacity`); os grupos nomeados ficaram como exceção registrada acima. **Movimento reduzido:** 48 de 48 OK. **FPS a 390 px, CPU 4x:** Catálogo 60,2 fps (pior quadro 32,8 ms, p95 17 ms), chat 60,3 fps, 0 long tasks.
- **Não medido:** o morph de volta ao cartão (os cartões só existem depois da API) e a confirmação em Safari (sem o aparelho).
- **Resultado por SPEC:** SPEC 7 OK; SPEC 10 OK (ida em morph, volta em fade, com o limite acima); SPEC 17 OK.
### Grupo 7: alvos de toque (SPEC 8), fim de fluxo marcante (SPEC 18) e menus com menos opções (SPEC 21)
**Alvos de 44 px e 8 px (7.1).** `anim-alvos44.mjs` mede `getBoundingClientRect` de todo controle visível do menu, do cabeçalho, do chat, de Meus Conteúdos e do login. A primeira rodada a 390 px reprovou: itens do menu a 6 px (5,4 px com o item atual a 103%) e, no login, a caixa "Mostrar senha" (18 por 18 px) e o link "Esqueci minha senha" (133 por 17 px). Correções: `li` do menu com `margin-bottom: 10px` (sobram 9,4 px ou mais); linha do "Mostrar senha" com `min-height: 44px` e pseudo-elemento `::after` sobre a linha toda (o rótulo e a caixa acionam juntos, o tamanho visual não muda); `.link-recuperar` com `min-height: 44px` e padding lateral. Achatar, feedback e exagero usam `scale` (propriedade individual), que não altera a caixa de layout (`offsetWidth/offsetHeight` iguais), então a área de toque original fica preservada. **Posições (390 por 844 px):** botão de enviar do chat em x 299 a 347 e y 670 a 716 (metade inferior, lado direito); botão do menu em x 16 a 60 e y 12 a 56 (lateral esquerda, 44 por 44 px). Nenhum elemento foi movido.
**Pico e fim (7.2).** Classe `.nx-pico` em `movimento.scss` (`@keyframes nx-pico`: só `opacity`, `translate` e `scale`, `--nx-dur-base` de 250 ms, `--nx-ease-out`) e `.nx-pico-item` (igual, com `--nx-atraso-secundario`). Usos: **Meus Conteúdos**, confirmação de publicar, tirar do ar, salvar e editar, com ícone `ic-check` dentro de `<div role="status">` e erro com ícone `ic-alert` em `<div role="alert">` (as duas regiões ficam sempre no DOM, o que faz o leitor de tela anunciar o texto que entra); **Desafio**, o banner de acerto ganhou `role="status"`, entra com `nx-pico` e o placar ("1 de 1 corretas") e o XP ganho entram logo depois com `nx-pico-item`; **chat**, a bolha já entrava com `nx-entrada` de 150 ms (`--nx-dur-fast`, grupo 6) e o botão de enviar já mostra `aria-busy` enquanto envia; **login**, a faixa de sucesso (`role="status"`, ícone de check, animação `nx-rise` que o componente já tinha) aparece junto com a primeira tela autenticada. Mensagens de erro agora dizem causa e ação: quiz ("Não foi possível enviar suas respostas, talvez por falha de conexão. Elas continuam marcadas: toque em "Enviar respostas" de novo."), Meus Conteúdos ("Confira a conexão e toque em salvar de novo") e carregamento do desafio e das perguntas. Com movimento reduzido ou `.sem-animacoes` a regra global zera a duração (0,01 ms) e texto e ícone continuam. **NÃO APLICÁVEL:** onboarding (o Nexo não tem). O fluxo de salvar e enviar continua mostrando só o loading, sem sucesso antecipado; a ação otimista segue só em Publicar, Despublicar e interruptores.
**Menus com menos opções (7.3).** `menu-itens.ts` ganhou `MENU_AGRUPADO` (principais e "Mais") e `LIMITE_PRINCIPAIS = 6`; `ITENS_DO_MENU` não mudou. Diretor (11 itens): à vista Dashboard, Alertas, Gestão de Evasão, Monitoramento Docente, Chat e Inscrições; em "Mais" Relatórios, Administração, Contas de acesso, Catálogo e Cadastros. Professor (9): à vista Dashboard, Frequência, Conteúdo ministrado, Avaliação, Correções e Chat; em "Mais" Notas e Engajamento, Comunicação e Meus Conteúdos. Aluno e administrador (6) não ganham "Mais". "Mais" é um `<button>` nativo (alcançável por Tab, aciona com Enter e Espaço) com `aria-expanded` e `aria-controls="menu-mais"`; a lista entra por `opacity` e `translate` (`nx-entra`, 250 ms). Quando a tela atual é um item de "Mais", o grupo abre sozinho (o item atual não fica escondido). O formulário de Meus Conteúdos mostra Título e Conteúdo; Resumo, Na prática e Tempo de leitura ficam em "Mais opções" (botão com `aria-expanded` e `aria-controls="mais-opcoes"`, abre sozinho ao editar um conteúdo que já tem esses campos e quando há erro de validação neles). Valores digitados continuam no formulário ao fechar o grupo.
- **Divergência registrada (Hick, requisito 21.5):** o Catálogo e Meus Conteúdos não têm filtros e nenhum foi criado.
- **Decisão (os 6 mais usados):** não há dado de uso; a escolha segue a frequência provável do papel (visão geral, rotina diária e o Chat) e fica numa lista de rotas, fácil de mudar.
- **Decisão (menu fechado não vira lista no DOM):** a lista de "Mais" só existe aberta (`@if`), para os links escondidos não entrarem na ordem de Tab; `aria-controls` aponta para o id que passa a existir ao abrir.
### Testes e build (grupo 7)
- `menu-itens.spec.ts` (5 testes novos: no máximo 7 principais, união igual à lista original, 6 principais no diretor e no professor, sem "Mais" para aluno e administrador, Chat à vista), `menu.spec.ts` reescrito (aluno e administrador sem "Mais"; professor e diretor com 6 links, "Mais" com `aria-expanded` e `aria-controls`, abrir e fechar, botão nativo, abertura automática na rota de "Mais"), `meus-conteudos.spec.ts` novo (5 testes: campos essenciais e "Mais opções", edição que abre o grupo, confirmação em `role="status"` com ícone e `nx-pico`, erro em `role="alert"` com a ação, salvar mostra "Salvando…" sem sucesso) e `quiz-desafio.spec.ts` (banner `role="status"` com placar e XP animados e erro de envio em `role="alert"`).
- `npm run test:ci`: 41 arquivos e 299 testes passando (antes 40 e 279). `npm run build`: sem aviso; bundle inicial 523,63 kB brutos (519,98 kB no grupo 6, +3,65 kB do `toSignal` e do roteador no menu) e `styles` 150,98 kB (150,63 kB); budgets inalterados.
### Verificação no Chrome sem interface (grupo 7)
Scripts `anim-alvos44.mjs` e `anim-fluxos7.mjs` (novos); evidências em `...\animacoes\grupo7\` (`alvos44.json`, `fluxos7.json`, capturas). 390 e 1280 px.
- **Alvos de 44 px e 8 px:** 390 px, 6 de 6 telas OK (login, menu do aluno, do professor e do diretor com "Mais" aberto, chat com conversa aberta, Meus Conteúdos com o formulário e "Mais opções" abertos): 0 alvo menor que 44 por 44 px e 0 par a menos de 8 px. 1280 px (informativo, a exigência vale até 767,98 px): 5 de 6; em Meus Conteúdos a lista de matérias tem 41 px de altura e os botões Editar e Tirar do ar 43 px. Não corrigido por estar fora da exigência.
- **Menu por perfil (8 de 8 OK, 390 e 1280 px):** aluno 6 itens, administrador 6, professor 6 principais mais 3 em "Mais" (9), diretor 6 principais mais 5 (11). Todas as rotas foram clicadas e chegaram ao caminho certo (0 inalcançável). Teclado: foco no botão "Mais", Enter muda `aria-expanded` para `true`, o foco fica no botão e Tab vai ao primeiro item da lista; a animação da lista é `nx-entra` de 250 ms só com `translate`, `opacity` e `scale`.
- **Publicar (tirar do ar e recolocar, estado original restaurado), 4 de 4 OK:** confirmação em `role="status"` com `ic-check` e uma animação `nx-pico` de 250 ms (`translate`, `opacity`, `scale`); com `prefers-reduced-motion` emulado a duração computada é de 0,01 ms e o texto e o ícone aparecem.
- **Desafio (envio interceptado por `Fetch.fulfillRequest`, nada é gravado), 8 de 8 OK:** sucesso com banner `role="status"` e três animações `nx-pico` de 250 ms (banner, placar, XP); erro 503 com `role="alert"`, causa e ação. Movimento reduzido: duração de 0,01 ms.
- **Login:** a faixa de sucesso (`role="status"`) existe em 121 ms (390 px) e 130 ms (1280 px) depois do toque, no mesmo instante da primeira tela autenticada, sem tela vazia: dentro dos 400 ms. **Chat:** bolha com `nx-entrada` de 0,15 s, 2 de 2 OK. Não foi enviada mensagem real (gravaria no servidor); a entrada foi medida nas bolhas que abrem com a conversa.
- **Resultado por SPEC:** SPEC 8 OK (390 px); SPEC 18 OK (publicar, desafio, chat e login; onboarding NÃO APLICÁVEL); SPEC 21 OK (menus e formulário; filtros NÃO CRIADOS, divergência acima).
### Verificação final (grupo 8, tarefa 8.1)
Rodada completa no Chrome sem interface (`C:\Program Files\Google\Chrome\Application\chrome.exe`, WebSocket nativo do Node, sem pacote novo) sobre o build servido em `127.0.0.1:4310`, com a base de dados do seed. Evidências (JSON bruto e capturas PNG por tela, viewport e tema) em `C:\Users\olafe\Documents\nexo-31-evidencias\animacoes\final\`. Telas: login, menu (professor e diretor com "Mais"), Meus Conteúdos, Catálogo, chat e configurações; 390 e 1280 px; tema claro e escuro; com e sem `prefers-reduced-motion` (e com `.sem-animacoes`).
- **`document.getAnimations()` e propriedades animadas (`anim-getanimations.mjs`):** 24 combinações (6 telas, 2 viewports, 2 temas), 0 reprovadas: só `transform`, `opacity`, `translate`, `scale`, cor de pintura e as exceções registradas, nenhuma duração acima de 500 ms fora do esqueleto e dos spinners.
- **Movimento reduzido (`anim-reduzido.mjs`, `Emulation.setEmulatedMedia` e `.sem-animacoes`):** 48 de 48 OK; duração máxima computada de 0,01 ms, atraso 0 e 0 animações em execução.
- **Primeiro feedback (`anim-feedback40.mjs`, `Input.dispatchTouchEvent` a 390 px e mouse a 1280 px, 8 combinações por viewport):** toque: pior caso de 33,6 ms e medianas de 20,7 a 26,3 ms; mouse: pior caso de 17 ms. Meta de 40 ms cumprida em 16 de 16. Onda (`nx-ripple`, 250 ms, `transform` e `opacity`) e movimento reduzido (sem onda, escurecimento) OK. Publicar com rede de 1,5 s de latência: o selo muda em 17 ms e o botão fica em `aria-busy` até a resposta (restaurado depois); Publicar offline: muda em 14,8 ms, reverte sozinho e mostra "Não foi possível alterar o conteúdo. Ele voltou ao estado de antes.".
- **Toques rápidos seguidos (`anim-interrupcao.mjs`):** 4 de 4 OK (3 toques no menu terminam no estado do último, navegação no meio da transição, 5 toques no interruptor; 0 animações em curso em até 600 ms).
- **FPS e long tasks a 390 px com CPU 4x (`Emulation.setCPUThrottlingRate`, rolagem de 5 s):** Catálogo 60,2 fps (302 quadros, pior quadro 33,3 ms, p95 16,9 ms, 0 long tasks); chat 60,2 fps (pior quadro 17,1 ms, 0 long tasks; a conversa do seed cabe na tela, sem rolagem).
- **Alvos de 44 px e 8 px (`anim-alvos44.mjs`):** 390 px, 6 de 6 telas OK; 1280 px, 5 de 6 (informativo).
- **Fluxos do grupo 7 (`anim-fluxos7.mjs`):** menus por perfil 8 de 8 OK, publicar 4 de 4, desafio 8 de 8, chat 2 de 2; login observado (confirmação em 121 e 130 ms).
- **Credenciais:** os quatro perfis do seed tinham senha disponível; nenhum perfil ficou "não medido".
### Resumo da entrega (grupo 8, tarefa 8.2)
**Durações por seletor** (todas por token, nenhuma acima de 500 ms fora de loading):
| Seletor ou efeito | Duração | Propriedades |
|---|---|---|
| `button`, `.btn`, `[role=button]` ao pressionar | 40 ms (`--nx-dur-feedback`) | `scale` (0,97), `opacity` (0,9) |
| `.nx-achatar`, `.gradient-btn`, `.btn-enviar`, `.custom-switch` | 40 ms ao pressionar, 250 ms na volta | `scale` (1,05 por 0,92) |
| `.nx-ripple` | 250 ms | `transform`, `opacity` |
| `.nx-exagero` / `nx-segue` | 250 ms / 150 ms (+60 ms) | `transform` (1,25), `scale` (1,1) |
| `.nx-elastico` | 350 ms, easing elástico | `transform` |
| `.nx-destaque` (item atual) | 250 ms (barra) e 150 ms (opacidade) | `transform`, `opacity`, `scale` (1,02) |
| `app-menu` (deslizar) | 250 ms | `transform`, `opacity`, `visibility` |
| `.sidebar-list > li` ao abrir o menu (`nx-curva`) | 250 ms, atraso de 60 ms | `translate`, `opacity`, `scale` |
| `.menu-abrindo .sidebar` (antecipação) | 100 ms | `translate` |
| `.nx-modal-entra`, `.nx-modal-sai`, `.nx-fundo-*` | 250 ms | `opacity`, `translate`, `scale` |
| `.nx-confirmacao-entra`, `.nx-detalhe-entra` | 350 ms | idem |
| `.nx-entrada` (listas) | 250 ms, atraso de 40 ms por item, limite de 250 ms | `opacity`, `translate` |
| `.bolha-wrap.nx-entrada` (chat) | 150 ms | `opacity`, `translate` |
| camada de sombra (`::after`) | 250 ms | `opacity` |
| View Transitions | 350 ms (150 ms em `vt-rapida`) | `opacity` (raiz) |
| `.nx-pico`, `.nx-pico-item`, `.nx-mais-entra` | 250 ms (+60 ms no item) | `opacity`, `translate`, `scale` |
| hover e foco de cor | 150 ms | `color`, `background-color`, `border-color` |
| troca de tema | 250 ms | cores |
| esqueleto (`esqueleto-brilho`) | 1200 ms | `background-position` (exceção de loading) |
**Decisões:** as das seções dos grupos 1 a 7 e, no grupo 7, os 6 itens principais por perfil, a lista de "Mais" que só existe aberta, o formulário de Meus Conteúdos com "Mais opções" e o envio de salvar sem sucesso antecipado. Onde as SPECs novas colidiram com a spec mobile anterior, valeram as novas (decisão 2). `prefers-reduced-motion` e `.sem-animacoes` zeram tudo (0,01 ms).
**Divergências:** Catálogo e Meus Conteúdos sem filtros (nenhum criado); Catálogo sem tela de detalhe (a continuidade usa Minhas Matérias para a disciplina); sem tela de notificações; conteúdos sem imagem; o chat não ganhou o componente de confirmação (já tinha a sua janela); o morph de volta ao cartão vira fade porque os cartões só existem depois da API; nos testes de desktop a exigência de 44 px não vale (lista de matérias com 41 px e botões de 43 px em Meus Conteúdos).
**NÃO APLICÁVEL:** curtir e favoritar (o equivalente é o interruptor), lista de notificações (usa-se Alertas), arrastar card, puxar para atualizar, deslizar entre abas, botão flutuante, notificação para tela, imagem de conteúdo no Catálogo, destaque recomendado, badge "novo" e onboarding.
**Medições:** ver "Verificação final" acima e as seções de cada grupo.
**Resultado por SPEC (2 a 21):**
| SPEC | Tema | Resultado |
|---|---|---|
| 2 | Exagero | OK |
| 3 | Origem do toque (ripple) | OK |
| 4 | Escalonamento | OK ("Carregar mais" no Chrome: NÃO TESTADO, o seed não tem mais de 20 conteúdos; coberto por teste de componente) |
| 5 | Efeito elástico | OK |
| 6 | Resposta rápida (40 ms) | OK |
| 7 | Antecipação | OK |
| 8 | Lei de Fitts | OK a 390 px (1280 px informativo: 5 de 6). Correção posterior: o "Mostrar senha" do login (checkbox 18×18 e rótulo 89×21, só o bloco com 44 px) ganhou área clicável de 44 px de altura que cobre a linha toda (`.form-check` com `min-height: 44px` e `::after` do rótulo com `inset: 0`, em `styles.scss`); medido a 390 e 1280 px: `elementFromPoint` nos 4 cantos e no centro cai no rótulo ou no checkbox, e o clique troca a senha de `password` para `text` |
| 9 | Entradas e saídas | OK |
| 10 | Continuidade | OK (volta em fade; morph de volta NÃO TESTADO; Safari NÃO TESTADO) |
| 11 | Movimento em curva | OK |
| 12 | Destaque do diferente | OK |
| 13 | Tempo certo | OK |
| 14 | Interrupção | OK |
| 15 | Ação secundária | OK |
| 16 | Profundidade | OK |
| 17 | Frequência de uso | OK |
| 18 | Pico e fim | OK (envio real de mensagem no chat NÃO TESTADO, para não gravar no servidor; a entrada da bolha foi medida) |
| 19 | Tokens e movimento reduzido | OK (preferência de movimento do sistema operacional real NÃO TESTADA; a medição usa a emulação do Chrome) |
| 20 | Achatar e esticar | OK |
| 21 | Lei de Hick | OK |
**Budgets (`angular.json`):** bundle inicial medido 523,63 kB brutos (519,98 kB no grupo 6; aviso em 543,373 kB e erro em 592,770 kB), `styles` 150,98 kB, nenhum `anyComponentStyle` acima do aviso de 7,766 kB. Nenhum budget foi alterado, e nenhuma dependência foi acrescentada ao `package.json`.
**Pendências humanas:**
- [ ] Celular Android real: conferir 60 fps na rolagem de listas, no menu e nas transições, com o aparelho de entrada de gama (o CPU 4x do Chrome é só indicador).
- [ ] Preferência de movimento do sistema operacional real: ligar "Reduzir movimento" (Android, iOS, Windows ou macOS) e conferir que o Nexo para de animar sem a opção do próprio app.
- [ ] Conferir a sensação do toque em tela real (os 40 ms medidos por `Input.dispatchTouchEvent` são indicador auxiliar).

## Segurança de upload (branch 31)

Spec: `.kiro/specs/nexo-seguranca-upload` (SEG-1 a SEG-7). Todo arquivo enviado por usuário (foto de perfil e anexos do chat) passa por um único ponto, o pacote `com.nexo.upload` do backend.

### Regras

- **Allowlist pelo conteúdo real (magic bytes).** Aceitos: JPEG, PNG, WebP, PDF e áudio (WebM, Ogg, MP3, MP4/M4A, WAV, AAC). O `Content-Type` e a extensão enviados pelo cliente não entram na decisão; o tipo gravado é o detectado. Foto de perfil aceita só imagem.
- **Recusados:** SVG e qualquer marcação (HTML, XML, script, com ou sem BOM), GIF, BMP, TIFF, ICO, executáveis (MZ, ELF, `#!`, Mach-O), ZIP, RAR, 7z, GZIP, BZIP2, XZ, TAR e os formatos Office (DOCX, XLSX e PPTX são ZIP). Extensões bloqueadas por nome (inclui extensão dupla e maiúsculas): svg, svgz, html, htm, xhtml, js, mjs, exe, dll, bat, cmd, sh, ps1, jar, apk, zip, rar, 7z, gz, tgz, bz2, xz, tar, docx, xlsx, pptx, gif. O arquivo compactado nunca é aberto: a recusa vem só da assinatura.
- **Imagem sempre regravada.** O servidor lê as dimensões pelo cabeçalho (sem decodificar), confere os limites, decodifica e grava de novo: JPEG volta JPEG (qualidade 0,85), PNG volta PNG, WebP vira PNG (com transparência) ou JPEG. Some EXIF, GPS, XMP, comentários e bytes depois do fim da imagem (poliglotas). A orientação do EXIF é aplicada aos pixels antes de ser descartada.
- **PDF:** começa com `%PDF-`, tem `%%EOF` nos últimos 1024 bytes e não contém `/Launch`, `/JavaScript`, `/JS` nem `/EmbeddedFile` em texto claro.
- **Nome e chave:** o nome de exibição perde caminho, caracteres de controle, aspas, `<` e `>`, fica com até 200 caracteres e termina na extensão do tipo real. A chave de armazenamento é um UUID hexadecimal de 32 caracteres, sem relação com o nome.
- **Entrega:** anexos saem como `attachment` com `filename*` (RFC 6266), `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox` e o tipo redetectado nos bytes. Dado gravado antes desta validação (por exemplo `text/html`) sai como `application/octet-stream`. A foto sai com os mesmos cabeçalhos, sem `attachment`.
- **Fotos de perfil continuam públicas** (`/api/fotos/{id}` é `permitAll`, porque `<img>` não envia `Authorization`). Compensações: 403 para `Sec-Fetch-Site: cross-site`, `Cross-Origin-Resource-Policy: same-site`, nenhum `Access-Control-Allow-Origin`, cache `private` (365 dias, imutável) e limite de leituras por IP.
- **Novo `DELETE /api/chat/anexos/{id}`:** 204 ao remetente da mensagem, 404 aos demais. Se a mensagem fica sem texto e sem anexos, ela também some. O servidor avisa os dois lados pelo WebSocket (`ANEXO_APAGADO` ou `APAGADA`).
- **nginx:** `client_max_body_size 16m` (o chat aceita 3 anexos de 5 MB) e CSP com `img-src 'self' data: blob:` e `media-src 'self' blob:`, igual ao `SecurityConfig`.

### Limites (`nexo.upload.*` no `application.yml`)

| Limite | Valor |
|---|---|
| Foto de perfil | 2 MB |
| Anexo do chat | 5 MB por arquivo, 3 por mensagem |
| Imagem | até 4096 px no maior lado e 12.000.000 de pixels (lidos do cabeçalho, em `long`) |
| Decodificações simultâneas | 2; a terceira recebe 429 com `Retry-After` |
| Cota por usuário | 50 MB somando anexos de chat; acima disso 413 e nada é gravado |
| Envios de anexo no chat | 20 por minuto e 100 por hora por usuário |
| Envios de foto | 10 por 10 minutos por usuário |
| Leituras de `/api/fotos/{id}` | 300 por minuto por IP (`ClienteIp`) |
| Saneamento de fotos antigas | `nexo.upload.sanear-legados=true` (desligado por padrão) |

### Decisões

- **WebP:** dependência `com.twelvemonkeys.imageio:imageio-webp:3.15.3` (resolveu no Maven Central). O plugin só lê; por isso o WebP é regravado como PNG ou JPEG. Se o plugin não estiver disponível, o WebP é recusado com 400 (falha segura; há teste com o plugin desligado).
- **Testes de propriedade:** `net.jqwik:jqwik:1.9.3` (escopo test), com `@Property(tries = 100)`. A versão 1.10.x foi evitada por ser mais nova que o JUnit Platform 1.12 do Spring Boot 3.5.
- **Limite de pixels vence o limite de lado:** 4096 x 4096 tem 16,7 milhões de pixels e é recusado; uma imagem de 4096 x 2900 (11,9 MP) é aceita. 4097 x 1 é recusada pelo lado.
- **Índice em `chat_mensagens(remetente_id)`:** não foi criado; o índice composto `(remetente_id, destinatario_id)` já cobre a consulta da cota pelo prefixo.
- **Anexos antigos:** continuam no banco e são entregues com o tipo redetectado. GIF antigo vira cartão de download (o front deixou de tratá-lo como imagem).
- **Mensagem de erro:** a foto de perfil lia `e.error.message`, mas o interceptor já normaliza o erro em `e.message`; o motivo do servidor (400, 413, 429) passou a aparecer.
- **Arquivos hostis só nos testes:** `ArquivosMaliciososDeTeste` gera tudo em memória (SVG, executável `.jpg`, JPEG poliglota, zip bomb aninhada, PNG de 20.000 x 20.000 px em streaming, JPEG com EXIF e GPS, HTML `.pdf`). Nenhum binário malicioso está versionado.

### Limites conhecidos

- Marcadores de PDF escritos com escape hexadecimal no nome (`/J#53`) não são vistos pelo detector; o PDF nunca é aberto no servidor e sai como download com CSP `sandbox`.
- Os limites de taxa ficam em memória (por instância): reiniciam com o servidor e, com várias réplicas, o teto efetivo é multiplicado.
- DOCX, XLSX e PPTX deixam de ser aceitos (são ZIP). Nada no Nexo dependia deles.
- Fotos e anexos gravados antes desta mudança só perdem EXIF/GPS com `nexo.upload.sanear-legados=true` (fotos de perfil); anexos antigos do chat não são reprocessados.
- Pode haver 429 legítimo para uma escola inteira atrás de um mesmo IP público na leitura de fotos (300 por minuto); o navegador cacheia a foto por 365 dias, o que reduz o risco.

### Resultado por requisito

Testes automatizados: `mvnw test` 310 testes verdes (eram 262), `npm run test:ci` 42 arquivos e 307 testes verdes (eram 41 e 299), `npm run build` verde (bundle inicial 523,63 kB, igual ao anterior). A verificação contra o servidor em execução (HTTP e navegador) não foi feita nesta etapa: o backend rodando ainda tem o código antigo. O script `verificar-seg.mjs` está pronto para rodar depois do reinício.

| Item | Testes automatizados | Servidor em execução (script) |
|---|---|---|
| SEG-1 SVG não executa código | OK | NÃO TESTADO |
| SEG-2 Conteúdo real, nome aleatório, servidor decide o tipo | OK | NÃO TESTADO |
| SEG-3 Zip bomb e compactados | OK | NÃO TESTADO |
| SEG-4 Image bomb | OK | NÃO TESTADO |
| SEG-5 EXIF e GPS removidos | OK | NÃO TESTADO |
| SEG-6 Cota, taxa, hotlink, exclusão pelo dono | OK | NÃO TESTADO |
| SEG-7 PDF e anexo não viram phishing | OK | NÃO TESTADO |

Para rodar a verificação contra o backend reiniciado:

```
$env:NEXO_SENHAS='<caminho do JSON do seed>'
node C:\Users\olafe\Documents\nexo-31-evidencias\scripts\seg\verificar-seg.mjs
```

Acrescente `--limites` para também esgotar os limites de taxa (21 envios de anexo e 11 de foto) e conferir o 429. O relatório vai para `C:\Users\olafe\Documents\nexo-31-evidencias\seg\resultado-seg.json`; as senhas nunca são impressas.

## SEO do site público (branch 31)

O site público é o próprio app Angular em `www.nexo-gestao-escolar.com.br`; não há landing separada. Só `/login` e `/esqueci-senha` são indexáveis.

### Decisões
- **D1 Fonte única:** `nexo/src/app/core/seo/seo.config.ts` (`ROTAS_SEO`) define title, description e se a rota é indexável. O `sitemap.xml` é igual a `gerarSitemap()` dessa tabela (teste compara).
- **D2 Padrão seguro:** rota sem `data.seo` ou não indexável sai `noindex, nofollow` e sem canonical. `SeoService` aplica as metas a cada `NavigationEnd` com `Meta.updateTag` (não duplica tags).
- **D3 robots.txt:** `Disallow: /` com `Allow` das duas rotas públicas e dos recursos estáticos. Não cita rotas internas, `/api`, `/ws` nem `h2-console` (o arquivo antigo funcionava como mapa das rotas por perfil). robots.txt não é controle de acesso.
- **D4 Domínio:** canonical, sitemap e Open Graph usam `https://www.nexo-gestao-escolar.com.br`.
- **D5 Open Graph:** `og-capa.png` nunca existiu. A referência foi removida e `og:image`/`twitter:image` usam `logo-nexo-v2-mark-512.png` (512x512), com `twitter:card=summary`. Esse PNG estava na lista de ignorados do `angular.json` (não iria para o build); foi retirado da lista.
- **D6 404:** a rota `**` deixou de redirecionar para `/login` e mostra `NaoEncontrada` (h1, noindex, link para `/login` ou para o painel do perfil). Limitação: o status HTTP continua 200 (soft 404, inerente a SPA com fallback).
- **D7 Demo fora do índice:** `X-Robots-Tag: noindex, nofollow` quando o Host não é de produção, e HSTS só em produção. Implementado no nginx (`docker/frontend`, três `map` + duas linhas em `security-headers.conf`) e no monolito Spring (`PoliticaSeoHost`, `CabecalhosSeoFilter`, propriedade `nexo.seo.hosts-producao`). Premissa: o proxy TLS preserva o `Host`; se reescrever, trocar `$host` por `$http_x_forwarded_host` no primeiro `map`.
- **D8 JSON-LD:** `Organization` e `SoftwareApplication` em `@graph` no `index.html`, sem `offers`, `aggregateRating` nem `review`.
- **Testes de propriedade:** `fast-check` não está no projeto e não foi adicionado. No frontend, gerador pseudoaleatório de semente fixa (200 iterações); no backend, `jqwik` (já existente).
- Verificador sem dependências: `nexo/scripts/verificar-seo.mjs` (arquivos públicos; modo `--base --host` para cabeçalhos por Host). Evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\seo\`.

### Resultado por SEO
| Item | Resultado | Evidência |
|---|---|---|
| SEO-1 sitemap e robots | OK | testes de propriedade e exemplo, `verificador-arquivos.txt`, arquivos servidos em 4310 |
| SEO-2 indexação e canonical por rota | OK | testes (Propriedades 1 a 3); navegador a 390 px: `/login` e `/esqueci-senha` `index, follow` com canonical; `/redefinir-senha` e 404 `noindex` |
| SEO-3 title, description e h1 | OK | title do `index.html` com 54 caracteres, description com 145; um `h1` por modo do Login (teste) |
| SEO-4 imagens e Open Graph | OK (capa 1200x630 pendente) | `og:image` existe; logo do Login tem alt, width e height; sem raster nas páginas públicas |
| SEO-5 JSON-LD | OK localmente / NÃO TESTADO em rich results | `JSON.parse` e campos no teste; console sem erros no navegador headless (o servidor 4310 não envia CSP; JSON-LD é dado e não é afetado por `script-src`) |
| SEO-6 links internos e 404 | OK | testes da `NaoEncontrada`; links `/login` e `/esqueci-senha` entre si |
| SEO-7 desempenho e rolagem | OK local | Lighthouse 12 mobile local: SEO 100 em `/login` e `/esqueci-senha`; desempenho 91, LCP 3,1 s, CLS 0, TBT 40 a 50 ms; sem rolagem horizontal a 390 px em `/login`, `/esqueci-senha`, `/redefinir-senha` e 404. gzip e cache imutável do nginx não foram alterados |
| SEO-8 HTTPS, URLs limpas, demo fora do índice | OK no Spring / NÃO TESTADO no nginx | jqwik (Propriedade 7) e `MockMvc` (`CabecalhosSeoFilterTest`); sem `http://` no código público; Docker indisponível na máquina, então `nginx -t` e `curl -H "Host"` ficaram sem execução |

Suítes: `npm run test:ci` 44 arquivos / 329 testes; `npm run build` bundle inicial 528,18 kB (aviso em 543.373 bytes); `mvnw test` 315 testes, 0 falhas.

### Pendências humanas (NÃO TESTADO)
- Google Search Console: enviar o sitemap e verificar a indexação de `/login` e `/esqueci-senha`.
- PageSpeed Insights e Core Web Vitals de campo em produção (o Lighthouse acima é local).
- Teste de resultados ricos para o JSON-LD.
- Redirecionamento do domínio sem `www` para `www` e HTTPS no proxy/DNS.
- Conferir `Host` recebido no proxy TLS e rodar `nginx -t` e `curl -I -H "Host: ..."` onde houver Docker.
- Arte da capa 1200x630 para o preview social.
- Reiniciar o backend para o filtro de Host passar a valer no processo em execução.

## Detalhes de design (branch 31)

Bloco D (D-1 a D-6) da spec `nexo-detalhes-design`. Só `transform` e `opacity` (D-2 também `filter` nos ícones; D-4 também `clip-path` nas imagens pequenas), tudo com tokens (`--nx-dur-*`, `--nx-ease*`, `--nx-dist-*`) e desligado por `prefers-reduced-motion` e `.sem-animacoes`. CSS em `nexo/src/styles/detalhes-design.scss`; teste em `core/detalhes-design-css.spec.ts`.

**D-0 (tokens).** Nomes reais da SPEC 19: `--nx-dur-fast` (150 ms), `--nx-dur-base` (250), `--nx-dur-slow` (350), `--nx-dur-antecipacao` (100), `--nx-ease`, `--nx-ease-out`, `--nx-ease-elastic`, `--nx-dist-1/2/3`. Nenhum token faltou. O serviço de movimento reduzido já existia como a função `movimentoReduzido()` (`core/nx-ripple.ts`); foi reaproveitada, sem criar `MovimentoReduzidoService`.

| Item | Decisão | Resultado |
| --- | --- | --- |
| D-1 Pulsar para confirmar | Diretiva `nxPulso` (`core/nx-pulso.ts`): `.nx-pulso`, 1 → 1,08 → 1, uma vez, `--nx-dur-slow` (350 ms). Aplicada nas mensagens de sucesso (Catálogo, Desafios, Contas, Meus Conteúdos/diário, Avaliações, Cadastro, Perfil) e no botão Salvar da Frequência (sinal `salvouAgora`). O selo "No ar/Fora do ar" do Catálogo já usa `nxExagero` (SPEC 2); o de Desafios ganhou o mesmo `nxExagero` em vez de um segundo efeito. No Perfil o botão Salvar some ao salvar, então pulsa a mensagem de sucesso (a de erro não pulsa). | OK (CSS no navegador; usos por teste, falha forçada NÃO TESTADO no navegador) |
| D-2 Ícone com desfoque | Componente `app-troca-icone`: duas camadas na caixa de 1 em, opacidade + blur (máx. 4 px) + escala 0,9 a 1, `--nx-dur-fast`. Aplicado no selo publicado/despublicado (olho ↔ x, `ic-off` mantido). NÃO APLICÁVEL, por não haver ícone que mude de estado: `app-config-switch` (é um checkbox), `tab-btn`, `filtro-aba`, filtros do Catálogo e item ativo do menu; também lido/não lido, favorito e olho de senha. | OK (CSS no navegador; selo real NÃO TESTADO no navegador) |
| D-3 Elástico | Nativo: `overscroll-behavior-y: contain` em chat, comunicação, diário de conteúdo e frequência; página e `cdk-virtual-scroll-viewport` intocados. A diretiva própria não foi feita (decisão do usuário: na dúvida, não fazer), então não há medição de 50 fps. Divergências: "notificações" = Alertas; puxar para atualizar não existe. | NÃO TESTADO no navegador (CSS por teste) |
| D-4 Máscara na imagem | Diretiva `img[nxRevela]` + `RevelacaoRegistro`: `clip-path` de 100% a 0 em `--nx-dur-slow` no `load`, uma vez por URL, sem revelar em erro, com movimento reduzido ou para `assets/` e `avatar-padrao`. Só foto de perfil (perfil, foto-perfil, menu-usuario), avatares (chat, dúvidas, frequência) e anexo de imagem do chat (placeholder com `aspect-ratio` 4/3). Logos, SVGs e `assets/` ficam de fora; imagens do Catálogo e capa de matéria são NÃO APLICÁVEL. Outros avatares de listas (dashboards, gestão, monitoramento) não receberam a diretiva. | OK (CSS no navegador; imagens reais NÃO TESTADO no navegador) |
| D-5 Limite de 400 ms | `carregandoComAtraso()` (`core/carregando-atraso.ts`): indicador só após 150 ms e por no mínimo 300 ms. Aplicado em Alertas, Catálogo, Desafios, Contas, Matérias (texto "Carregando…"), "Salvando…" do Perfil e de "Salvar matérias" (Cadastro). O estado imediato (botão desabilitado, SPEC 6) não muda. Meus Conteúdos já usa esqueleto; frequência, registrar conteúdo e publicar/despublicar seguem com o estado atual (spinner/botão desabilitado). Não medido o tempo do toque ao resultado em rede lenta. | NÃO TESTADO no navegador (testes com relógio falso) |
| D-6 Uso frequente | Prevalece sobre as SPEC 4, 9, 11 e 15: menu com `transform` 150 ms e `opacity` 100 ms; itens do menu sem entrada em sequência (SPEC 15) e sem recuo do painel (SPEC 7); lista "Mais" só com fade de 100 ms; bolha enviada no chat com `nx-sem-entrada`. Abas, abrir chat e voltar à lista não tinham animação de entrada. A SPEC 9 segue valendo para modais e toasts; SPEC 4 para as listas. Testes antigos das SPEC 7, 9 e 15 foram atualizados para a regra nova. | OK (CSS do menu no navegador) |

**Verificação.** Scripts em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\animacoes\detalhes-design-*.mjs`; evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\design\` (`d1.json`, `d2.json`, `d4.json`, `d6.json`, `resumo.json`, capturas). Sem login (o arquivo de senhas do seed não é lido), as medidas usam a tela de login com elementos de teste que recebem as classes reais do CSS publicado. Tudo que depende de telas autenticadas ficou coberto por teste de componente e registrado como NÃO TESTADO no navegador. Alvo de 44 px a 390 px: só o checkbox do login (18 px) fica abaixo.
