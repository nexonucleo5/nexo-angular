# Implementation Plan: nexo-diretor-cor

## Overview

Trabalho em `C:\nexo-angular-31` (branch `31`). Primeiro o Verificador_Cor roda em modo de diagnóstico para registrar o "antes", depois o Diretor entra no escopo do redesign, as cores fixas viram tokens, as telas são corrigidas se a medição apontar quebra, e por fim testes, build, verificação, documentação e commit. O código de aplicação só muda nas tarefas indicadas; não há alteração de backend, rotas ou itens do menu.

## Tasks

- [x] 1. Criar o Verificador_Cor e registrar o "antes"
  - [x] 1.1 Criar `nexo/scripts/verificar-diretor-cor.mjs` a partir de `verificar-diretor-visual.mjs`
    - Copiar o núcleo CDP, `entrar`, `definirTema`, `forcarHover`, `medirLink` e `capturar`; manter o arquivo antigo
    - Chrome em `C:\Program Files\Google\Chrome\Application\chrome.exe`, WebSocket nativo do Node, sem instalar pacotes
    - Códigos de saída 0, 1, 2 (Chrome ausente) e 3 (sem cabeçalho em 15 s)
    - _Requirements: 8.1, 8.2, 8.9_

  - [x] 1.2 Implementar a medição de menu, cabeçalho e Menu_Usuario nos quatro perfis
    - Perfis `diretor`, `professor`, `admin`, `aluno`; temas claro e escuro; larguras 1366 e 390 px (abrir a barra pelo botão de 3 riscos em 390 px)
    - Menu: fundo e borda da barra, rodapé, texto e ícone em repouso, hover e ativo, sombra do ativo
    - Cabeçalho: fundo, linha inferior, cor e família do `h2`, cor dos 3 riscos, fundo do hover do botão, painel do Menu_Usuario, avatar ou foto
    - Comparar o Diretor com os outros três e registrar falhas com perfil, elemento, estado, tema, largura e valores
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 7.1, 7.2, 8.3, 8.4, 8.5_

  - [x] 1.3 Implementar a varredura das telas do Diretor
    - Rotas: `/diretor-dashboards`, `/alertas`, `/evasao`, `/monitoramento`, `/relatorios`, `/inscricoes`, `/cadastro`, `/catalogo`, `/catalogo/desafios`, `/desafios`, `/contas`, `/admin-dashboard`, `/configuracoes`, `/perfil`, `/mensagens`
    - Por tela, tema e largura: `scrollWidth <= innerWidth`, título visível, ao menos um cartão ou tabela com altura maior que zero, zero erros de console
    - Comparar fundo da página e primeiro cartão com os do Professor ou Admin
    - Capturas em `C:\Users\olafe\Documents\nexo-31-evidencias\spec1-diretor-cor\`, nomeadas por perfil, tema, largura, estado e tela
    - _Requirements: 4.1, 4.2, 6.1, 6.2, 6.3, 6.5, 8.6, 8.7, 8.8_

  - [x] 1.4 Subir o front e a API e rodar o script para registrar o "antes"
    - Reaproveitar o arranjo do script antigo (build em `nexo/dist` com servidor estático e proxy da API, mesma origem)
    - Salvar a saída como evidência do diagnóstico (falhas esperadas no Diretor) em `...\spec1-diretor-cor\antes\`
    - _Requirements: 8.5, 8.8_

- [x] 2. Incluir o Diretor no escopo do redesign
  - [x] 2.1 Remover a exclusão do Diretor em `nexo/src/styles/nexo-tokens.scss`
    - `$nx-escopo: ':where(.app-layout)';`
    - Atualizar o comentário do bloco "Escopo do redesign" e os comentários das seções mobile que dizem que o Diretor fica de fora
    - Não adicionar nenhum seletor por perfil
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [x] 2.2 Conferir `app/menu/menu.scss`
    - Confirmar que as cores de repouso, hover, ativo e rodapé vêm de variáveis ou tokens que o escopo cobre e que não há Cor_Antiga
    - Alterar o arquivo só se o Verificador_Cor apontar diferença de foco ou de cor
    - _Requirements: 2.1, 2.5, 2.6, 2.7_

- [x] 3. Trocar as cores fixas antigas por tokens
  - [x] 3.1 Arquivos globais: `styles.scss` e `app/app.scss`
    - `styles.scss` linhas 302 (hover dos 3 riscos, `color-mix` 10%), 407, 455, 489, 528, 666, 685, 703; `app.scss` linha 96
    - Regras de substituição do design (token para borda, texto e foco; `color-mix` para fundo translúcido)
    - _Requirements: 3.2, 5.1, 5.2, 5.6_

  - [x] 3.2 Telas do Diretor
    - `diretor-dashboard.scss` 34, 76, 83; `gestao-evasao.scss` 23, 44, 67; `monitoramento-docente.scss` 21, 97; `relatorios-diretor.scss` 32, 51, 59; `catalogo.scss` 73
    - Preservar as cores de estado (verde, vermelho, âmbar, azul)
    - _Requirements: 4.4, 5.1, 5.2, 5.6_

  - [x] 3.3 Telas compartilhadas com o Diretor
    - `configuracoes/settings-base.scss` 43, 104; `perfil/perfil.scss` 101; `foto-perfil/foto-perfil.scss` 49, 79; `trocar-senha/trocar-senha.scss` 26, 52; `botao-ouvir/botao-ouvir.scss` 16, 17, 20, 21; `sobre/sobre.scss` 27, 37; `suporte/suporte.scss` 9, 38, 60, 64
    - _Requirements: 5.1, 5.2, 5.6_

  - [x] 3.4 Cor do gráfico em `relatorios-diretor.ts`
    - Criar um helper que lê `--nx-brand` de `document.documentElement` e devolve `rgba` a 55%, com reserva `#6D28D9`; usar na linha 101 no lugar de `rgba(155,47,255,0.55)`
    - Manter `#ef4444` e `#2ec4b6` (cores de estado)
    - _Requirements: 5.3, 5.4, 5.6_

  - [x] 3.5 Teste unitário do helper de cor do gráfico
    - Com `--nx-brand` definido, devolve `rgba` com a opacidade pedida; sem a variável, devolve o valor de reserva
    - _Requirements: 5.3_

  - [x] 3.6 Conferir que não resta Cor_Antiga em `nexo/src`
    - `Select-String` por `#9b2fff` e por `rgba\(\s*155\s*,\s*47\s*,\s*255` deve retornar zero ocorrências; tratar qualquer outra Cor_Antiga encontrada no caminho do Diretor
    - _Requirements: 5.5_

- [x] 4. Checkpoint - Escopo e cores
  - `git diff` deve mostrar só os arquivos listados nas tarefas 2 e 3 e o script novo. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 1.2, 5.5_

- [x] 5. Verificar e corrigir as telas do Diretor
  - [x] 5.1 Rodar o Verificador_Cor após o rebuild e listar as falhas
    - Falhas de cor (menu, cabeçalho, fundo, cartões) e de layout (rolagem horizontal, título ausente, erro de console) por tela, tema e largura
    - _Requirements: 2.1, 3.1, 3.4, 4.1, 4.2, 6.1, 6.2, 6.3, 8.5_

  - [x] 5.2 Corrigir no SCSS de cada tela o que a medição apontar
    - Quebra por fonte mais larga, altura mínima de botões ou animação de entrada: ajustar na tela (quebra de linha, `min-width: 0`, `overflow-wrap`, `flex-wrap`), sem restaurar a exclusão e sem mexer nos Perfis_Referencia
    - Se nada falhar, não alterar nada e registrar "nenhuma correção necessária"
    - Repetir o Verificador_Cor até o código de saída 0
    - _Requirements: 3.5, 6.1, 6.4, 6.5, 6.6, 7.3, 7.4_

  - [x] 5.3 Conferir contraste e troca de tema
    - Medir razão de contraste de texto e fundo do Link_Menu em Repouso e do Item_Ativo nos dois temas (mínimo 4,5:1)
    - Alternar o tema pelo Menu_Usuario sem recarregar e confirmar a nova paleta no menu, no cabeçalho e na tela atual
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 6. Checkpoint - Verificação passando
  - Verificador_Cor com código de saída 0. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 8.5, 8.9_

- [x] 7. Testes, build e capturas finais
  - [x] 7.1 Rodar `npm run test:ci` em `nexo/` e corrigir falhas causadas pela mudança
    - _Requirements: 9.1_

  - [x] 7.2 Rodar `npm run build` em `nexo/` e corrigir erros de SCSS ou de orçamento
    - Orçamento `anyComponentStyle`: aviso em 7766 b, erro em 8472 b
    - _Requirements: 9.2_

  - [x] 7.3 Rodar o Verificador_Cor sobre o build final e salvar as capturas
    - Capturas "depois" em `C:\Users\olafe\Documents\nexo-31-evidencias\spec1-diretor-cor\`
    - _Requirements: 8.8, 8.9_

- [x] 8. Documentação e commit
  - [x] 8.1 Atualizar `DOCUMENTACAO-PROJETO-APLICADO.md`
    - Substituir as notas das linhas 283 e 287 (Diretor fora do escopo; cor em repouso diferente) pela decisão desta spec: Diretor dentro do escopo
    - Registrar o diagnóstico (correção parcial, não ambiente), as telas conferidas, o resultado do Verificador_Cor e a limitação do gráfico com troca de tema
    - Listar como pendência humana apenas a conferência visual final das capturas
    - _Requirements: 9.3, 9.5_

  - [x] 8.2 Commitar na branch `31`
    - Conferir `git branch --show-current` igual a `31`; adicionar os arquivos por nome (nada de `git add .`)
    - Mensagem `FIX: alinha a cor do menu e das telas do diretor aos outros perfis`
    - _Requirements: 9.4_

- [x] 9. Checkpoint final
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Não há subtarefas opcionais: o design dispensa testes de propriedade, e o Verificador_Cor é a evidência principal.
- O Diretor não volta a ser excluído do `$nx-escopo`; quebras de layout são corrigidas na tela.
- Pendência humana: conferência visual final das capturas em `C:\Users\olafe\Documents\nexo-31-evidencias\spec1-diretor-cor\`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4"] },
    { "id": 3, "tasks": ["2.1"] },
    { "id": 4, "tasks": ["2.2", "3.1", "3.2", "3.3", "3.4"] },
    { "id": 5, "tasks": ["3.5", "3.6"] },
    { "id": 6, "tasks": ["5.1"] },
    { "id": 7, "tasks": ["5.2"] },
    { "id": 8, "tasks": ["5.3"] },
    { "id": 9, "tasks": ["7.1"] },
    { "id": 10, "tasks": ["7.2"] },
    { "id": 11, "tasks": ["7.3"] },
    { "id": 12, "tasks": ["8.1"] },
    { "id": 13, "tasks": ["8.2"] }
  ]
}
```
