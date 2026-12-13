# Implementation Plan: nexo-detalhes-design

## Overview

Implementa o Bloco D (D-1 a D-6) depois de `nexo-animacoes`, reaproveitando os tokens da SPEC 19. Trabalho na branch `31`, em `C:\nexo-angular-31\nexo`. Cada grupo termina com testes (`npm run test:ci`), build (`npm run build`), verificação CDP (evidências em `C:\Users\olafe\Documents\nexo-31-evidencias\detalhes-design\`) e commit `FEAT: descrição em português`. Design sem Correctness Properties (apresentação), então não há tarefas de teste de propriedade.

## Tasks

- [x] 1. Preparação e base compartilhada (D-0)
  - [x] 1.1 Confirmar a dependência e os tokens reais da SPEC 19
    - Conferir em `src/styles/nexo-tokens.scss` os nomes dos tokens de duração, easing e distância criados por `nexo-animacoes`
    - Trocar os alias do `design.md` pelos nomes reais; se faltar token, registrar em `DOCUMENTACAO-PROJETO-APLICADO.md` e parar a tarefa afetada
    - Confirmar se `nexo-animacoes` já criou um serviço de movimento reduzido e reutilizá-lo; senão criar `MovimentoReduzidoService`
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 1.2 Criar a base de classes globais e o teste de CSS
    - Criar o bloco D em `src/styles.scss` (classes `nx-pulso`, `nx-troca-icone`, `nx-revela-*`, `nx-sem-entrada`) usando só tokens
    - Criar `detalhes-design-css.spec.ts` (padrão de `core/mobile-css.spec.ts`): sem `ms`/`s`/`cubic-bezier` soltos, só `transform`/`opacity` (mais `filter` em D-2 e `clip-path` em D-4), bloco `prefers-reduced-motion` e `.sem-animacoes`
    - _Requirements: 1.1, 1.3, 1.4, 1.5_

  - [x] 1.3 Criar a base de verificação CDP
    - Criar `detalhes-design-lib.mjs` em `C:\Users\olafe\Documents\nexo-31-evidencias\scripts\` com viewports (1366 x 900 e 390), tema claro/escuro, `prefers-reduced-motion` e gravação de JSON e capturas na pasta de evidências
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 2. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.
  - Rodar `npm run test:ci` e `npm run build`; commit `FEAT: base dos detalhes de design (tokens e testes)`
  - _Requirements: 9.1, 9.3, 9.4_

- [x] 3. D-1 Pulsar para confirmar
  - [x] 3.1 Implementar `NxPulsoDirective`
    - Aplicar `.nx-pulso` (1 → 1,08 → 1, uma vez, `transform`), remover em `animationend`, reiniciar sem empilhar, ignorar com movimento reduzido
    - _Requirements: 2.1, 2.2, 2.3, 2.8, 2.9_

  - [x] 3.2 Aplicar nos elementos de confirmação existentes
    - Selo "No ar/Fora do ar" em `catalogo.html` e `catalogo-desafios.html`
    - Mensagens de sucesso em `catalogo`, `catalogo-desafios`, `contas`, `diario-conteudo`, `avaliacoes`, `cadastro`
    - Botão Salvar de `perfil` e de `diario-frequencia` (sinal de um ciclo `salvouAgora`, sem criar mensagem nova)
    - Garantir que o caminho de erro não pulsa
    - _Requirements: 2.4, 2.5, 2.6, 2.7_

  - [x]* 3.3 Escrever testes unitários da diretiva e dos pontos de uso
    - Aplica uma vez, reinicia, não pulsa em erro nem com movimento reduzido
    - _Requirements: 2.1, 2.3, 2.7, 2.8, 2.9_

  - [x] 3.4 Verificação CDP do D-1
    - Script `detalhes-design-d1.mjs`: `getAnimations()` do selo, duração 280 a 320 ms, escala máxima 1,08, falha forçada sem pulso, desktop e 390 px, claro e escuro, movimento reduzido
    - _Requirements: 8.1, 8.2, 8.3, 8.5_

- [x] 4. Checkpoint D-1 - testes, build e commit
  - Ensure all tests pass, ask the user if questions arise.
  - `npm run test:ci`, `npm run build`, documentar em `DOCUMENTACAO-PROJETO-APLICADO.md`; commit `FEAT: pulso de confirmação ao salvar e publicar (D-1)`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 5. D-2 Ícone com desfoque
  - [x] 5.1 Implementar `app-troca-icone`
    - Duas camadas na mesma caixa fixa, `opacity` + `filter: blur` (máx. 4 px) + `scale` (0,9 a 1) em `--nx-dur-curta`, interrompível (transição CSS)
    - _Requirements: 3.5, 3.6, 3.7, 3.8_

  - [x] 5.2 Aplicar nos lugares que existem
    - Selo publicado/despublicado (Catálogo e Catálogo de Desafios, mantendo `ic-off`), `app-config-switch`, `tab-btn`, `filtro-aba`, filtros do Catálogo e item ativo do menu (`menu.html`)
    - Registrar na documentação que lido/não lido, favorito e olho de senha são NÃO APLICÁVEL
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.9_

  - [x]* 5.3 Escrever testes unitários
    - Alterna estados, tamanho constante, troca instantânea com movimento reduzido
    - _Requirements: 3.5, 3.6, 3.8_

  - [x] 5.4 Verificação CDP do D-2
    - Script `detalhes-design-d2.mjs`: estilos computados em 0, 100 e 250 ms, caixa de tamanho constante, 3 trocas rápidas terminam no estado certo, claro/escuro, 390 px e desktop, movimento reduzido
    - _Requirements: 3.5, 3.7, 8.1, 8.2, 8.3, 8.7_

- [x] 6. Checkpoint D-2 - testes, build e commit
  - Ensure all tests pass, ask the user if questions arise.
  - `npm run test:ci`, `npm run build`, documentação; commit `FEAT: troca de ícone com desfoque (D-2)`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 7. D-3 Elástico no fim das listas
  - [x] 7.1 Aplicar `overscroll-behavior` nas listas com rolagem própria
    - `chat.scss` (mensagens), `comunicacao.scss`, `diario-conteudo.scss`, `diario-frequencia.scss`; manter o nativo na rolagem da página
    - Não tocar no `cdk-virtual-scroll-viewport` da lista de contatos
    - _Requirements: 4.1, 4.5, 4.7_

  - [x] 7.2 Avaliar e, se passar, implementar `NxElasticoDirective`
    - Listeners passivos, sem `preventDefault`, `transform` em elemento interno, deslocamento máx. 16 px com resistência, retorno em até 350 ms com easing elástico, desligado com movimento reduzido
    - Se conflitar ou ficar abaixo de 50 fps em 390 px, manter só o nativo e registrar o motivo
    - _Requirements: 4.2, 4.3, 4.4, 4.6, 4.8, 4.9_

  - [x]* 7.3 Escrever testes unitários
    - Função de resistência: monotônica e limitada a 16 px; nenhum `preventDefault` chamado; diretiva inativa com movimento reduzido
    - _Requirements: 4.2, 4.4, 4.8_

  - [x] 7.4 Verificação CDP do D-3
    - Script `detalhes-design-d3.mjs`: gesto além do fim em Catálogo, Meus Conteúdos, Alertas e mensagens do chat; `scrollTop` segue rolando; viewport do chat sem `transform`; fps ≥ 50 em 390 px; claro/escuro e movimento reduzido
    - Registrar divergências: notificações (usar Alertas) e puxar para atualizar (inexistente). NÃO TESTADO no navegador (exige login); cobertura por teste de CSS
    - _Requirements: 4.4, 4.5, 4.6, 4.7, 4.9, 8.1, 8.2, 8.3_

- [x] 8. Checkpoint D-3 - testes, build e commit
  - Ensure all tests pass, ask the user if questions arise.
  - `npm run test:ci`, `npm run build`, documentação (decisão D-3); commit `FEAT: fim de lista com overscroll controlado (D-3)`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 9. D-4 Revelar imagem com máscara
  - [x] 9.1 Implementar `NxRevelaDirective` e `RevelacaoRegistro`
    - `clip-path` de 100% a 0 em `--nx-dur-longa` no evento `load`, uma vez por URL, sem revelação em `error`, ignorada com movimento reduzido
    - _Requirements: 5.1, 5.6, 5.7, 5.8_

  - [x] 9.2 Reservar espaço e aplicar nas imagens reais da rede
    - Foto de perfil (`perfil.html`, `foto-perfil.html`, `menu-usuario.html`), avatares de lista e do chat, `anexo-img` do chat (placeholder com `aspect-ratio`)
    - Excluir logos, SVGs, `avatar-padrao.svg` e `assets/`; registrar NÃO APLICÁVEL para imagens do Catálogo e capa de matéria
    - Limitar a revelação às imagens visíveis em listas longas
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.9, 5.10_

  - [x]* 9.3 Escrever testes unitários
    - Revela uma vez por URL, não revela em `error`, placeholder com dimensões, sem revelação com movimento reduzido
    - _Requirements: 5.1, 5.4, 5.6, 5.7, 5.8_

  - [x] 9.4 Verificação CDP do D-4
    - Script `detalhes-design-d4.mjs`: rede lenta simulada, `clip-path` durante e depois, `layout-shift` somando 0, segunda exibição sem revelação, claro/escuro, 390 px e desktop, movimento reduzido
    - _Requirements: 5.1, 5.5, 5.6, 8.1, 8.2, 8.3_

- [x] 10. Checkpoint D-4 - testes, build e commit
  - Ensure all tests pass, ask the user if questions arise.
  - `npm run test:ci`, `npm run build`, documentação (decisão D-4); commit `FEAT: revelação de imagem com máscara (D-4)`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 11. D-5 Limite de 400 ms
  - [x] 11.1 Implementar o carregamento com atraso
    - Helper que liga o indicador após 150 ms e o mantém por pelo menos 300 ms; versão estática com movimento reduzido
    - _Requirements: 6.3, 6.4, 6.8_

  - [x] 11.2 Aplicar nos fluxos com rede
    - Publicar/despublicar, salvar perfil, salvar frequência, registrar conteúdo, abrir Matérias, Meus Conteúdos e Alertas, "carregar mais"; indicador no lugar da ação; erro com "Tentar novamente"
    - _Requirements: 6.1, 6.2, 6.5, 6.6_

  - [x]* 11.3 Escrever testes unitários
    - Relógio falso: não liga antes de 150 ms, fica ≥ 300 ms, erro troca o indicador pela mensagem
    - _Requirements: 6.3, 6.4, 6.5_

  - [x] 11.4 Verificação CDP do D-5
    - Script `detalhes-design-d5.mjs`: `Network.emulateNetworkConditions` lenta; tempo do toque até resultado ou loading visível ≤ 400 ms em cada fluxo; sem piscada; desktop e 390 px, claro/escuro
    - _Requirements: 6.1, 6.7, 8.1, 8.2, 8.5_

- [x] 12. Checkpoint D-5 - testes, build e commit
  - Ensure all tests pass, ask the user if questions arise.
  - `npm run test:ci`, `npm run build`, documentação (decisão D-5 com as medidas); commit `FEAT: resposta visível em até 400 ms (D-5)`
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 13. D-6 Uso frequente abre na hora
  - [x] 13.1 Retirar animação de entrada do uso frequente
    - Menu abrir/fechar (`menu.scss`, `styles.scss`), troca de abas (`avaliacoes`, `cadastro`, `materias`), abertura do chat, mensagem enviada e volta para a lista: sem entrada ou fade ≤ 100 ms
    - Registrar o conflito com SPEC 4, 9, 11 e 15 e a regra que prevalece
    - _Requirements: 7.1, 7.2, 7.4, 7.5, 7.6_

  - [x]* 13.2 Escrever testes de CSS
    - Classes de uso frequente sem duração acima de 100 ms e sem `transform` de entrada
    - _Requirements: 7.1, 7.2, 7.4_

  - [x] 13.3 Verificação CDP do D-6 e da rodada final
    - Script `detalhes-design-d6.mjs`: menu, aba, chat, envio e volta com `getAnimations()` vazio ou `opacity` ≤ 100 ms; 3 toques rápidos terminam no estado certo; alvos ≥ 44 x 44 px em 390 px
    - Rodada final de D-1 a D-6 com resultado OK / FALHOU / NÃO TESTADO por item em `detalhes-design\resumo.json`
    - _Requirements: 7.1, 7.3, 8.5, 8.6, 8.7_

- [x] 14. Checkpoint final - testes, build, documentação e commit
  - Ensure all tests pass, ask the user if questions arise.
  - `npm run test:ci`, `npm run build`, `DOCUMENTACAO-PROJETO-APLICADO.md` completo (itens, tokens, divergências, decisões D-3 a D-6, resultados); commit `FEAT: uso frequente sem espera e fechamento do bloco D (D-6)`
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

## Notes

- Tasks marcadas com `*` são opcionais (testes unitários), mas a verificação CDP e o teste de CSS da tarefa 1.2 são parte do portão de cada grupo
- Esta spec depende de `nexo-animacoes` (SPEC 19, 13 e 17) e só deve ser executada depois dela
- Itens inexistentes no produto (lido/não lido, favorito, olho de senha, notificações, capa de matéria, imagens do Catálogo, enviar atividade, puxar para atualizar) ficam NÃO APLICÁVEL e não são criados
- Não alterar backend, contratos de API nem regras de negócio

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["3.1", "5.1", "7.1", "9.1", "11.1"] },
    { "id": 3, "tasks": ["3.2", "5.2", "7.2", "9.2", "11.2"] },
    { "id": 4, "tasks": ["3.3", "5.3", "7.3", "9.3", "11.3", "13.1"] },
    { "id": 5, "tasks": ["3.4", "5.4", "7.4", "9.4", "11.4", "13.2"] },
    { "id": 6, "tasks": ["13.3"] }
  ]
}
```
