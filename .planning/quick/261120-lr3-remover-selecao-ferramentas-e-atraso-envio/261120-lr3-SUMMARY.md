---
quick_id: "261120-lr3"
slug: "remover-selecao-ferramentas-e-atraso-envio"
description: "Remover clique em ferramentas (+), simplificar para pesquisa direta e desacelerar clique de envio"
created: "2026-11-20T19:33:00.000Z"
completed: "2026-11-20T19:34:00.000Z"
status: complete
---

# Quick Task Summary: Pesquisa Direta e Desaceleração do Clique de Envio

## O que foi feito
1. **Remoção de Cliques em Ferramentas / '+'**:
   - Ajustado `extension/content/orchestrator.js` para nunca clicar no botão de ferramentas, no botão '+' ou em menus por padrão (`options.enableToolSelection === true` agora é estritamente opcional).
   - O fluxo padrão agora foca e digita o prompt diretamente na caixa de pesquisa principal do Gemini.
2. **Desaceleração do Ritmo de Envio (Pausa Humana)**:
   - Em `extension/content/promptInjector.js`, inserido um atraso deliberado (`preClickDelayMs`, 1500ms no navegador real) após a digitação do prompt e antes do acionamento do botão de envio.
   - Adicionada retenção de pressão realista de 100ms entre os eventos `pointerdown/mousedown` e `pointerup/mouseup/click`.
   - Isso permite que o framework Google Wiz processe completamente o texto digitado e prepare a requisição de busca antes do despacho do clique.
3. **Reempacotamento e Testes**:
   - Bundle `extension/content/content.js` recompilado com `esbuild`.
   - 81 testes Node.js da extensão e 20 testes Pytest do backend executados com 100% de sucesso.
