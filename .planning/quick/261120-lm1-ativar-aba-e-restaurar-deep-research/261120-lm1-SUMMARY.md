---
quick_id: "261120-lm1"
slug: "ativar-aba-e-restaurar-deep-research"
description: "Ativar aba em primeiro plano, restaurar seleção de Deep Research e despachar eventos de envio nativos"
created: "2026-11-20T19:18:00.000Z"
completed: "2026-11-20T19:19:00.000Z"
status: complete
---

# Quick Task Summary: Ativação em Primeiro Plano e Restauração de Pesquisa no Gemini

## O que foi feito
1. **Abertura da Aba em Primeiro Plano (`active: true`)**:
   - Atualizado `extension/background/tabManager.js` para criar a aba com `active: true` por padrão, eliminando o *background throttling* do Chromium (`document.hidden === true`) que impedia o Gemini de inicializar as ferramentas de Grounding (Google Search) em tempo real.
   - Atualizados testes de ciclo de vida de abas e do Service Worker.
2. **Restauração da Seleção da Ferramenta Deep Research**:
   - Em `extension/content/orchestrator.js`, a seleção de ferramenta voltou a ser executada por padrão (`options.enableToolSelection !== false`), mantendo fallback gracioso caso não seja localizada.
3. **Disparo Confiável de Eventos de Envio**:
   - Em `extension/content/promptInjector.js`, implementado polling de espera pela habilitação do botão de envio pelo framework Google Wiz/Angular e despacho de cadeia completa de eventos de ponteiro/mouse (`pointerdown`, `mousedown`, `pointerup`, `mouseup`, `click`) antes do `.click()`.
4. **Reempacotamento e Validação**:
   - Bundle `extension/content/content.js` recompilado com `esbuild`.
   - 81 testes Node.js da extensão e 20 testes Pytest do backend executados com 100% de sucesso.
