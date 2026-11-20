---
quick_id: "261120-lht"
slug: "estabilidade-de-sessao-prontidao-do-dom-"
description: "Estabilidade de sessão, prontidão do DOM e detecção resiliente de ferramentas no Gemini Web"
created: "2026-11-20T18:29:00.000Z"
status: "in-progress"
---

# Quick Plan: Estabilidade de Sessão e Prontidão do DOM no Gemini Web

## Contexto
O usuário relatou que o Gemini Web respondia com *"Não tenho acesso a dados em tempo real nem a ferramentas de busca na web nesta sessão"*, enquanto a navegação manual realizava buscas normalmente.
A causa raiz é que o Content Script submetia o prompt prematuramente nos primeiros milissegundos após o carregamento, antes da aplicação SPA do Gemini hidratar e concluir o handshake de WebSockets e autorizações de Grounding (Google Search) com os servidores do Google. Além disso, a aba aberta com `active: false` sofria throttling de background do Chromium, e a ativação da ferramenta Deep Research falhava instantaneamente por falta de polling/espera.

## Objetivos
1. **Ativação da Aba com Foco (`active: true`)**:
   - Ajustar `extension/background/tabManager.js` para permitir/padronizar abertura ativa da aba, evitando throttling de WebSockets e grounding pelo Chromium.
2. **Espera de Prontidão da Sessão (Readiness Guard)**:
   - Adicionar espera inteligente em `extension/content/orchestrator.js` para garantir que o cliente Gemini esteja totalmente hidratado e conectado aos serviços de busca antes de injetar o prompt.
3. **Detecção Resiliente da Ferramenta Deep Research**:
   - Atualizar `extension/content/toolSelector.js` com polling/espera assíncrona com timeout configurável (evitando falha imediata a 0ms).
   - Em `orchestrator.js`, se a ferramenta for encontrada, ativá-la; se não for encontrada, continuar normalmente no chat com busca web (sem abortar com erro fatal).
4. **Injeção do Prompt com Verificação de Habilitação do Botão de Envio**:
   - Atualizar `extension/content/promptInjector.js` para aguardar a habilitação do botão de envio antes do clique ou envio via Enter.
5. **Aprovação Flexível do Plano**:
   - Permitir em `extension/content/planApprover.js` que, caso a resposta comece a ser gerada diretamente (sem exibição de card de plano), o fluxo avance para o monitoramento contínuo sem timeout de 60s.
6. **Reempacotamento e Testes**:
   - Recompilar `extension/content/content.js` com o `esbuild`.
   - Executar suíte completa de testes da extensão e backend.
