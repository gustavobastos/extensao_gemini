---
phase: quick
plan: 261202-59t
subsystem: extension, backend
tags: [deduplication, race-condition, service-worker, prompt-injector, sqlite]
requires: []
provides:
  - "Mutex em GET_ACTIVE_TASK e proteção contra fallthrough sem activeTabId"
  - "Clique único no botão de envio e guarda de reentrância no content script"
  - "Deduplicação atômica de prompts ativos em POST /tarefas"
affects:
  - extension/background/background.js
  - extension/content/promptInjector.js
  - extension/content/orchestrator.js
  - extension/content/content.js
  - backend/app/services.py
tech-stack:
  added: []
  patterns:
    - "Promise-chain mutex para serialização de handlers assíncronos no Service Worker"
    - "BEGIN IMMEDIATE + verificação de existência para idempotência em fila SQLite"
key-files:
  created:
    - .planning/quick/261202-59t-corrigir-causas-de-execucao-duplicada-de/PLAN.md
    - .planning/quick/261202-59t-corrigir-causas-de-execucao-duplicada-de/SUMMARY.md
  modified:
    - extension/background/background.js
    - extension/content/promptInjector.js
    - extension/content/orchestrator.js
    - extension/content/content.js
    - backend/app/services.py
    - extension/tests/background.test.js
    - extension/tests/prompt_injector.test.js
    - backend/tests/test_api.py
    - .planning/STATE.md
status: complete
completed: 2026-12-02
---

# Quick Task 261202-59t: Corrigir causas de execução duplicada de tarefas

## Resumo das Alterações
- **Service Worker (`extension/background/background.js`)**:
  - Serializado `GET_ACTIVE_TASK` com `taskClaimLock` (promise chain) para impedir que chamadas concorrentes leiam `TAB_OPENED` simultaneamente.
  - Adicionado tratamento explícito quando `state.activeTaskId` existe sem `state.activeTabId` em `handlePollTick()`, evitando fallthrough para `fetchNextTask()`.
- **Content Script (`extension/content/promptInjector.js`, `orchestrator.js`, `content.js`)**:
  - Removido o loop redundante em múltiplos alvos e duplo disparo (`MouseEvent("click")` + `.click()`) em `injectAndSubmitPrompt`; agora dispara apenas um clique efetivo no alvo resolvido.
  - Adicionada guarda `window.__geminiBridgeAutomationStarted` na inicialização automática de `orchestrator.js` e recompilado `content.js` via `esbuild`.
- **Backend (`backend/app/services.py`)**:
  - `criar_tarefa` agora usa `BEGIN IMMEDIATE;` e retorna a tarefa existente se já houver registro `pendente` ou `em_progresso` com o mesmo `prompt`.

## Verificação
- `node --test extension/tests/*.test.js`: **104/104** testes aprovados.
- `./.venv/bin/pytest`: **28/28** testes aprovados.
