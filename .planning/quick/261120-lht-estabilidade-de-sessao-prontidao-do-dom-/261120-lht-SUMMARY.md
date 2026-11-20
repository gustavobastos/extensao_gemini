---
quick_id: "261120-lht"
slug: "estabilidade-de-sessao-prontidao-do-dom-"
description: "Estabilidade de sessão, prontidão do DOM e detecção resiliente de ferramentas no Gemini Web"
created: "2026-11-20T18:29:00.000Z"
completed: "2026-11-20T18:34:00.000Z"
status: complete
---

# Quick Task Summary: Estabilidade de Sessão e Prontidão do DOM

## O que foi feito
1. **Espera de Prontidão da Sessão SPA (Readiness Guard)**:
   - Adicionada função `waitForSessionReadiness` em `extension/content/orchestrator.js` aguardando 3,5 segundos no ambiente do navegador real antes de injetar o prompt, garantindo que o handshake de WebSockets e serviços de Grounding (Google Search) estejam totalmente conectados.
2. **Seleção Resiliente da Ferramenta Deep Research**:
   - `selectDeepResearch` em `extension/content/toolSelector.js` agora realiza polling assíncrono com timeout configurável em vez de checagem instantânea de 0ms.
   - Em `orchestrator.js`, se a ferramenta for encontrada, ela é selecionada; se não for encontrada, o script não aborta a tarefa fatalmente, prosseguindo com o chat padrão com busca na web.
3. **Detecção Flexível de Resposta Direta no Observador de Plano**:
   - `watchAndApprovePlan` em `extension/content/planApprover.js` agora identifica se o Gemini iniciou a resposta diretamente (Stop button / indicador de geração) sem exibir um card de plano, avançando imediatamente para a coleta da resposta sem esperar o timeout de 60 segundos.
4. **Reempacotamento e Testes**:
   - Reempacotado `extension/content/content.js` com o `esbuild`.
   - Testes unitários atualizados e validados com 100% de aprovação (Node.js e Pytest).
