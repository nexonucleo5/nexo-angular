# Specs — Animações no Nexo (19 princípios do reel) — texto original do usuário, 09/12/2026

> Arquivo de origem entregue pelo usuário. Não editar: as specs Kiro derivadas ficam nas pastas irmãs.

## Prompt de execução (do usuário)
Ordem: 1) SPEC 1 primeiro (cor do menu do diretor; antes de corrigir, conferir se é código ou ambiente: a rodada 1 da branch 31 deu OK no desktop, verificar se a correção foi parcial). 2) SPEC 2 a 21 (SPEC 6 = feedback em até 40 ms; SPEC 18 = Regra do pico e do fim). 3) Bloco B (SEG-1 a SEG-7). 4) Bloco C (SEO-1 a SEO-8) do site público www.nexo-gestao-escolar.com.br (não do demo da EC2). 5) Bloco D (D-1 a D-6); os itens 2, 6, 8 e 9 do reel já estão cobertos pelas SPEC 10, 16, 8 e 21 — não duplicar.
Regras: trabalhar na branch 31 (criada a partir da DEVELOP), nunca na master. Não pedir nem expor segredo/chave; se algo precisar de chave ou permissão de segurança, pular, registrar no relatório final e continuar. No fim, verificação final (login, menu, Meus Conteúdos, Catálogo, chat, configurações — desktop e mobile) com resultado por spec: OK / FALHOU / NÃO TESTADO. Não fazer perguntas; se travar numa decisão, escolher a opção mais segura, registrar e continuar.

## Contexto
- Regra geral para todas as specs: animações só com `transform` e `opacity` (nunca animar `width`, `height`, `top`, `left` ou propriedades que forçam reflow); respeitar `prefers-reduced-motion`; verificar em mobile (~390 px) e desktop.
- Fonte do Bloco A: reel de ericsampx "19 princípios de animação" (Antes vs Depois). Exemplos Antes/Depois de Achatar e esticar e da Lei de Hick não foram captados e não devem ser inventados.

## SPEC 1 — Cor do menu do diretor (nova cor do sistema)
- Pedido do Gabriel (09/12, após teste): o menu do diretor ainda está com a cor do sistema antigo; administrador, aluno e professor já estão com a nova cor (roxos). O diretor tem que ficar igual.
- Causa conhecida: os tokens de design excluem explicitamente o layout do diretor; pode haver cores fixas no menu do diretor.
- Onde: layout/menu do diretor, incluindo cabeçalho, item ativo, ícones e estados (hover/ativo). Conferir todas as telas do diretor, não só a principal.
- Comportamento: mesmos tokens de cor (roxos) dos menus de admin, aluno e professor; nenhum resquício da cor antiga.
- Aceite: logado como diretor, o menu é visualmente igual em paleta aos outros perfis; nenhum elemento do menu usa a cor antiga; item ativo e ícones seguem os tokens.
- Verificar: diretor lado a lado com professor e admin (desktop e ~390 px); buscar cores fixas antigas no código do menu.
- Atenção: a rodada 1 da branch 31 tinha dado OK no desktop; verificar se o ambiente testado tinha o código da 31 ou se a correção foi parcial.

## SPEC 2 — Exagero (overshoot)
- Pequeno exagero deixa a interação visível (coração que escala além e volta). Onde: curtir/favoritar conteúdo, selo de notificação, botão de publicar. Comportamento: escala até ~1,25x e volta em até 300 ms, easing de saída suave. Aceite: visível sem parecer bug; termina no tamanho original; só `transform`. Verificar: favoritar 3x seguidas sem travar.

## SPEC 3 — Origem do toque (ripple)
- Feedback nasce onde o dedo tocou. Onde: botões, itens de lista (conteúdos, notificações, chats), cards do Catálogo. Comportamento: ripple/escurecimento a partir do ponto tocado; soltar completa o fade. Aceite: aparece em até 100 ms; origem é o ponto do toque. Verificar: tocar em cantos diferentes do mesmo botão.

## SPEC 4 — Escalonamento (stagger)
- Itens de lista entram um depois do outro. Onde: Meus Conteúdos, Catálogo, notificações, mensagens do chat, turmas/matérias. Comportamento: atraso ~40 ms por item (fade + leve translateY); conjunto visível completa em até 500 ms. Aceite: sequencial e perceptível; ≤500 ms; rolar não reanima itens já vistos. Verificar: abrir Meus Conteúdos e Catálogo.

## SPEC 5 — Efeito elástico (toggle com overshoot)
- Toggle passa do ponto final e volta. Onde: publicar/despublicar, troca de tema, filtros e switches de configuração. Comportamento: overshoot leve, até 350 ms, easing elástico. Aceite: sutil; estado final inequívoco; responde a toques rápidos. Verificar: ligar/desligar publicar 3x seguidas.

## SPEC 6 — Resposta rápida (feedback em até 40 ms)
- Botão responde na hora (vídeo: Antes 300 ms / Depois 40 ms). Onde: todos os botões de ação (publicar, salvar, enviar mensagem, curtir, entrar). Comportamento: estado visual muda em até 40 ms (opacidade/escala); ação real pode completar depois (otimista) com reversão visível se falhar. Aceite: nenhum botão "morto" esperando rede; falha volta o estado e mostra erro. Verificar: publicar com rede lenta; simular falha.

## SPEC 7 — Antecipação
- Pequeno movimento contrário antes do principal. Onde: arrastar card para arquivar/excluir, abrir menu lateral, puxar para atualizar, deslizar entre abas. Comportamento: recuo/indicador de ~100 ms antes do movimento. Aceite: perceptível sem atrasar a ação. Verificar: arrastar um card.

## SPEC 8 — Lei de Fitts (alvos grandes)
- Onde: todos os interativos no mobile (menu, botões, toggles, enviar do chat, ícones de ação). Comportamento: área mínima 44x44 px; frequentes perto do polegar. Aceite: nenhum interativo menor que 44x44 em ~390 px; sem toque acidental. Verificar: medir alvos no menu, chat e Meus Conteúdos.

## SPEC 9 — Entradas e saídas suaves (fade + slide)
- Onde: menu lateral, modais, toasts, dropdowns, telas de detalhe. Comportamento: `opacity` + `transform`, 200–300 ms, nos dois sentidos (a saída existe). Aceite: abrir e fechar menu, modal e toast animam nos dois sentidos. Verificar: abrir/fechar menu, modal e toast.

## SPEC 10 — Continuidade (elemento compartilhado)
- Elemento tocado continua no lugar ao mudar de tela. Onde: card de conteúdo do Catálogo → detalhe; notificação → tela correspondente. Comportamento: título/imagem do card cresce até o cabeçalho do detalhe; resto em fade. Aceite: sem piscada nem salto; voltar retorna ao mesmo ponto da lista. Verificar: abrir um conteúdo e voltar.

## SPEC 11 — Movimento em curva
- Trajetórias em arco, não retas. Onde: botão flutuante/menu, arrastar e soltar, transições de tela, entrada de cards. Comportamento: curvas de Bézier. Aceite: natural; tempo segue a SPEC 13. Verificar: observar transições.

## SPEC 12 — Destaque do diferente
- Item recomendado/diferente se destaca. Onde: destaque no Catálogo, filtro ativo, aba atual, matéria atual, badge "novo". Comportamento: cor do token + leve escala/elevação; demais neutros. Aceite: óbvio à primeira vista; um destaque por grupo; não depende só de cor. Verificar: achar o destaque do Catálogo em menos de 1 s.

## SPEC 13 — Tempo certo (escala de duração)
- Micro-interações 150–250 ms; transições de tela 300–400 ms; nada acima de 500 ms, exceto skeleton/loading. Aceite: todas as animações nessa escala. Verificar: listar durações no código.

## SPEC 14 — Animação interrompível
- Onde: navegação, abrir/fechar menu, toggles, transições de lista. Comportamento: tocar duas vezes rápido ou navegar no meio não congela; nova animação parte do estado atual. Aceite: sem estado travado; nada enfileirado. Verificar: 3 toques rápidos no menu; navegar no meio; toggle rápido.

## SPEC 15 — Ação secundária (follow-through)
- Secundários seguem o principal com atraso. Onde: arrastar card (sombra/conteúdo), abrir menu (itens depois do painel), notificações. Comportamento: atraso ~50–80 ms, mesma direção. Aceite: sutil, não parece lag. Verificar: abrir o menu.

## SPEC 16 — Profundidade (elevação e sombra)
- Onde: cards, modais, menu lateral, botões, toasts. Comportamento: ao pressionar/focar, sobe (translateY + sombra maior); modais sobre fundo escurecido. Aceite: elevação acompanha o estado; modal sempre tem backdrop; sombra não some de repente. Verificar: pressionar card; abrir modal.

## SPEC 17 — Frequência de uso
- Frequentes rápidas, raras/perigosas mais lentas. Onde: abrir conteúdo e enviar mensagem (≤200 ms); excluir/despublicar e confirmar (≥300 ms, com confirmação clara). Aceite: abrir conteúdo e enviar mensagem são as mais rápidas; excluir tem confirmação visível.

## SPEC 18 — Regra do pico e do fim
- A lembrança vem do pico e do final. Onde: fim dos fluxos — publicar conteúdo, concluir atividade, enviar mensagem, login/onboarding. Comportamento: pico e encerramento caprichados, com feedback claro e sensação de conclusão; nenhum fluxo termina em tela vazia, erro seco ou silêncio. Aceite: concluir publicar/enviar/atividade mostra confirmação nítida e agradável.

## SPEC 19 — Tokens globais de animação + acessibilidade (base)
- Durações (150/250/350 ms), easings (padrão, elástico, saída suave) e distâncias (4/8/16 px) como tokens reutilizáveis, no mesmo lugar dos tokens de cor; nenhum valor solto; `prefers-reduced-motion` reduz/desliga; 60 fps no mobile. Aceite: sem duração/easing solto fora dos tokens; com redução de movimento, animações somem ou ficam mínimas; sem jank em ~390 px.

## SPEC 20 — Achatar e esticar
- Ao pressionar, deforma levemente (escala Y ~0,92 e X ~1,05) e volta em até 250 ms, só `transform`, sem distorcer texto/ícone. Onde: botões de ação, toggles, curtir/favoritar, cards ao tocar, selo de notificação. Aceite: sutil; volta ao formato exato; sem deslocar layout.

## SPEC 21 — Lei de Hick
- Menos opções visíveis, decisão mais rápida. Onde: menus, filtros do Catálogo e de Meus Conteúdos, formulários (criar conteúdo, atividade), configurações. Comportamento: só o essencial; secundárias agrupadas ("mais filtros", menu secundário) ou em segundo passo; no máximo ~5–7 escolhas principais por vez. Aceite: menu, Catálogo e criar conteúdo com poucas escolhas visíveis; ação principal achada em menos de 1 s; nada essencial escondido, só agrupado.

## Bloco B — Segurança de upload (reel de okauanbattista)
- Superfícies (confirmar no código): anexos do chat (chat_anexos), fotos de perfil (fotos_perfil), conteúdos de aula/matéria e atividades. Todas as specs valem para todos os endpoints de upload. "100% protegido" é gancho do vídeo; as specs mitigam os 7 riscos.
- SEG-1 SVG não executa código: rejeitar SVG (aceitar só JPEG, PNG, WebP). Se um dia precisar: sanitizar e servir com `Content-Security-Policy: sandbox` e `Content-Disposition: attachment`. Aceite: SVG com script rejeitado; arquivo salvo não executa script.
- SEG-2 Validar conteúdo real: magic bytes contra allowlist; não confiar no MIME do cliente; nome aleatório no armazenamento; guardar fora da raiz web; servir por controller autenticado. Aceite: .exe renomeado para .jpg rejeitado; nomes aleatórios; nada executável pelo servidor.
- SEG-3 Zip bomb: se o Nexo não precisa de ZIP, bloquear .zip/.rar/.7z. Se precisar: limites de tamanho descompactado, quantidade e taxa de compressão. Aceite: zip bomb rejeitada antes de encher o disco.
- SEG-4 Image bomb: limite de arquivo (5–10 MB) e de dimensões (rejeitar ou reduzir acima de 4096 px no lado maior); teto de pixels total; processar com memória limitada. Aceite: imagem de 20.000 px rejeitada ou reduzida sem pico de memória.
- SEG-5 Remover EXIF/GPS no servidor em todo upload de imagem; guardar só a imagem limpa. Aceite: foto com GPS fica sem GPS no arquivo guardado.
- SEG-6 Não virar hospedagem grátis: cota por usuário, limite por arquivo, login para baixar (sem link público), controller autenticado, limite de taxa, bloquear hotlink, usuário pode apagar os próprios arquivos. Aceite: link sem login dá 401; cota respeitada.
- SEG-7 PDF/anexo não vira phishing: validar assinatura de PDF; servir todo arquivo de usuário com `Content-Disposition: attachment` e `Content-Type` seguro; nunca servir HTML de usuário como página; pré-visualização só em iframe sandbox ou imagem. Aceite: "PDF" que é HTML rejeitado ou só baixado.
- Testes com arquivos maliciosos só em ambiente de teste, nunca em produção.

## Bloco C — SEO técnico do site público (reel de Rafael Coltro)
- Alvo: www.nexo-gestao-escolar.com.br, não o demo da EC2 (HTTP num IP, não deve ser indexado). O app fica atrás de login: só páginas públicas entram no SEO. A revisão de 07/12 achou o robots.txt listando rotas internas (/api/, /ws/, /h2-console/).
- SEO-1 sitemap.xml só com URLs públicas; robots.txt libera as públicas e bloqueia /api/, /ws/, /h2-console/ e rotas do app, sem anunciar rotas internas.
- SEO-2 Páginas públicas indexáveis com canonical para a própria URL; rotas do app com noindex; nenhum noindex indevido.
- SEO-3 Title único (~60 caracteres), description única (~160), um único H1, H2/H3 em ordem.
- SEO-4 Imagens comprimidas (WebP), width/height definidos, alt descritivo, lazy abaixo da dobra; sem CLS por imagem.
- SEO-5 JSON-LD Organization (nome Nexo, site, logo) e, se fizer sentido, EducationalOrganization/SoftwareApplication; válido.
- SEO-6 Links internos entre páginas públicas; nenhum 404 interno; página 404 própria.
- SEO-7 Manter gzip e cache imutável; Core Web Vitals verde no mobile (PageSpeed Insights); sem rolagem horizontal em 390 px.
- SEO-8 Produção só HTTPS, sem conteúdo misto; URLs limpas; Search Console com sitemap enviado; demo da EC2 fora do índice (noindex ou robots).
- Fora do escopo: estratégia de conteúdo, palavras-chave e backlinks.

## Bloco D — 10 detalhes de design (reel de jorgedaweb)
- Já cobertos (não duplicar): item 2 "Expandir o cartão" = SPEC 10; item 6 "Escurecer o fundo" = SPEC 16; item 8 Fitts = SPEC 8; item 9 Hick = SPEC 21.
- D-1 Pulsar pra confirmar: ao concluir com sucesso, o elemento de confirmação (check, "Salvo", selo de publicado) pulsa uma vez (~1 → 1,08 → 1, ~300 ms), sem loop. Onde: salvar/publicar conteúdo, configurações, perfil, enviar atividade, confirmar frequência.
- D-2 Ícone com desfoque: troca de ícone/estado com crossfade `filter: blur` + escala em ~150–200 ms, sem salto nem piscada. Onde: publicado/despublicado, lido/não lido, favorito, olho de mostrar senha, troca de aba/filtro, ícone do menu.
- D-3 Elástico no fim das listas: ao rolar além do início/fim, o conteúdo acompanha com resistência e volta elástico em até ~350 ms; não interfere em puxar-pra-atualizar; respeita reduced-motion. Onde: Catálogo, Meus Conteúdos, histórico do chat, notificações, listas de alunos/turmas.
- D-4 Revelar imagem com máscara: `clip-path` animado ~300–400 ms, uma vez; espaço reservado antes do carregamento (placeholder do mesmo tamanho). Onde: imagens de conteúdo, foto de perfil, anexos de imagem do chat, capa de matéria.
- D-5 Limite de 400 ms: em até 400 ms do toque, o usuário vê o resultado ou um loading claro no lugar certo; loading some sem piscada.
- D-6 Uso frequente abre na hora: abrir/fechar menu, trocar de aba, abrir o chat, enviar mensagem, voltar pra lista — sem animação de entrada ou fade mínimo ≤100 ms; animações caprichadas ficam para momentos raros e de pico (SPEC 18).

## Verificação final (do usuário)
- SPEC 1 primeiro: diretor x outros perfis (desktop e mobile).
- Percorrer login, menu, Meus Conteúdos, Catálogo, chat, configurações em ~390 px e desktop; com `prefers-reduced-motion`; toques rápidos seguidos.
- Bloco B com arquivos maliciosos de teste (SVG com script, .exe renomeado para .jpg, zip bomb, imagem de 20.000 px, foto com GPS, PDF com login falso) — só em teste.
- Bloco C no site público: /sitemap.xml, /robots.txt, title/description/H1, PageSpeed Insights, Search Console.
- Bloco D: pulsada, desfoque de ícone, elástico de lista, revelação de imagem com rede lenta, resultado/loading em ≤400 ms, menu e abas sem espera.
- Resultado por spec: OK / FALHOU / NÃO TESTADO.