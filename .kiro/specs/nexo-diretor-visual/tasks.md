# Implementation Plan: nexo-diretor-visual

## Overview

Trabalho em `C:\nexo-angular-31` (branch `31`). Primeiro o menu do Diretor (SPEC-21), depois a verificação do cabeçalho (SPEC-22), a bateria de testes, o commit e a documentação. Nenhuma tarefa altera o `$nx-escopo` de `nexo-tokens.scss`.

## Tasks

- [x] 1. Alinhar o menu do Diretor ao do Professor (SPEC-21)
  - [x] 1.1 Ajustar formato e tipografia em `menu-diretor.scss`
    - Raio `var(--nx-radius-card, 14px)`, fonte 17 px, ícone 22 px, `transition: background 0.2s, color 0.2s`
    - Copiar `white-space: nowrap` do `span` e `pointer-events: auto`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [x] 1.2 Trocar as cores fixas por tokens da marca em `menu-diretor.scss`
    - Hover: fundo `color-mix(... var(--nx-brand, #6D28D9) 10% ...)` e ícone `var(--nx-brand, #6D28D9)`
    - Ativo: manter `--nx-brand-deep`, sombra por `color-mix` a 30%, cor do `span` branca e estado `.active:hover` a 85% com preto
    - Remover `#9b2fff` e `rgba(155, 47, 255, …)` do arquivo
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 3.2_

- [x] 2. Checkpoint - Confirmar escopo do SPEC-21
  - `git diff` deve mostrar só `menu-diretor.scss`; `nexo-tokens.scss` sem alteração. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 3.1, 3.2_

- [x] 3. Criar o Verificador_Visual (CDP nativo)
  - [x] 3.1 Descobrir como autenticar no app sem backend real
    - Ler `AuthService` e o guard de rotas em `nexo/src/app`; escolher entre gravar a sessão no storage e interceptar a API com o domínio `Fetch` do CDP
    - Definir como servir o front (build já em `nexo/dist` com servidor estático em Node, ou `ng serve` iniciado pelo script em segundo plano)
    - _Requirements: 6.1_

  - [x] 3.2 Criar `nexo/scripts/verificar-diretor-visual.mjs` com o núcleo CDP
    - Subir o Chrome sem interface em `C:\Program Files\Google\Chrome\Application\chrome.exe`, conectar por `WebSocket` nativo do Node, sem instalar pacotes
    - Implementar `navegar`, `definirLargura`, `avaliar`, `capturar` e encerramento limpo do Chrome e do diretório temporário
    - Tratar Chrome ausente (código 2) e página sem cabeçalho em 15 s (código 3)
    - _Requirements: 6.1, 6.5_

  - [x] 3.3 Implementar a medição de estilos do menu (Diretor x Professor)
    - Para claro e escuro: fundo e cor do ícone em hover e ativo, raio, fonte e fonte do ícone; falhar se algum par divergir
    - Conferir os valores esperados: claro #6D28D9 e #5B21B6; escuro #A78BFA e #7C3AED
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 2.1, 2.2, 2.3, 6.2, 6.3_

  - [x] 3.4 Implementar a medição do cabeçalho
    - Larguras 900, 1000, 1100 e 1200 px, barra aberta e fechada, papel Diretor com nome e cargo longos
    - Interseção entre botão de menu, título, logo visível e bloco do usuário; reticências ou texto inteiro em `.user-name` e `.user-class`; ausência de rolagem horizontal
    - Logo oculta de 900 a 1199 px com barra aberta, visível em 1200 px e com a barra fechada
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 6.4_

  - [x] 3.5 Salvar capturas de tela
    - Gravar PNG de cada combinação (papel, tema, largura, barra) em `C:\Users\olafe\Documents\nexo-31-evidencias\`
    - _Requirements: 6.5_

- [x] 4. Rodar a verificação e corrigir o cabeçalho se necessário (SPEC-22)
  - [x] 4.1 Executar o Verificador_Visual e registrar o resultado
    - Anotar o que a F30 já atende e o que falha, com larguras e elementos
    - _Requirements: 4.1, 4.2, 4.3, 5.1, 5.2, 5.3, 6.2, 6.3, 6.4_

  - [x] 4.2 Corrigir em CSS somente o que a medição apontar
    - Alterar a seção "HEADER COM A BARRA ABERTA" de `nexo/src/styles.scss` (por exemplo reticências no `h2` entre 992 e 1200 px) com seletor válido para todos os papéis
    - Se nada falhar, não alterar o arquivo e registrar "nenhuma correção necessária"
    - Rodar o Verificador_Visual de novo até passar
    - _Requirements: 5.4, 4.2, 4.4_

- [x] 5. Checkpoint - Verificação visual passando
  - Verificador_Visual com código de saída 0. Ensure all tests pass, ask the user if questions arise.

- [x] 6. Testes e build
  - [x] 6.1 Rodar `npm run test:ci` em `nexo/` e corrigir falhas causadas pela mudança
    - _Requirements: 6.6_

  - [x] 6.2 Rodar `npm run build` em `nexo/` e corrigir erros de SCSS ou de orçamento
    - _Requirements: 6.6_

- [x] 7. Documentação e commit
  - [x] 7.1 Atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`
    - Registrar SPEC-21 e SPEC-22 na seção "10. Histórico da develop", com as divergências da spec e a nota de que o Diretor segue fora do escopo do redesign, exceto o menu
    - Listar como pendência humana apenas a conferência visual final dos prints
    - _Requirements: 3.4, 7.2, 7.3_

  - [x] 7.2 Commitar na branch `31`
    - Conferir `git branch --show-current` igual a `31`; adicionar os arquivos por nome (`menu-diretor.scss`, o script, `styles.scss` se alterado, a documentação)
    - Mensagem no formato `PREFIXO: descrição em português`, por exemplo `fix: alinha menu do diretor ao do professor e verifica cabeçalho`
    - _Requirements: 7.1_

- [x] 8. Checkpoint final
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Não há subtarefas opcionais: o design dispensa testes de propriedade, e a verificação é o próprio Verificador_Visual.
- Pendência humana: conferência visual final dos prints em `C:\Users\olafe\Documents\nexo-31-evidencias\`.
- `.btn-hamburguer:hover` (`styles.scss` linha 311) usa roxo fixo para todos os papéis. Fica fora desta spec.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "3.1"] },
    { "id": 1, "tasks": ["1.2", "3.2"] },
    { "id": 2, "tasks": ["3.3", "3.4"] },
    { "id": 3, "tasks": ["3.5"] },
    { "id": 4, "tasks": ["4.1"] },
    { "id": 5, "tasks": ["4.2"] },
    { "id": 6, "tasks": ["6.1"] },
    { "id": 7, "tasks": ["6.2"] },
    { "id": 8, "tasks": ["7.1"] },
    { "id": 9, "tasks": ["7.2"] }
  ]
}
```
