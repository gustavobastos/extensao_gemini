---
phase: quick
plan: 261126-wao
subsystem: extension-and-backend
tags: [idempotency, concurrency, service-worker, prompt-injector, sqlite]
completed: 2026-11-27T02:17:00Z
status: complete
---

# Quick Task 261126-wao: Evitar execução duplicada da mesma tarefa

## Resumo das Alterações

1. **Service Worker (`extension/background/background.js`)**:
   - Adicionado lock `isPolling` em `handlePollTick()` para impedir execuções concorrentes de polling.
   - Restringido `GET_ACTIVE_TASK` (e mensagens de ciclo de vida `AUTH_REQUIRED`, `PLAN_APPROVED`, `RESEARCH_PROGRESS`, `HEARTBEAT`, `TASK_COMPLETED`, `TASK_FAILED`) para validar `sender.tab.id === state.activeTabId`.
   - `GET_ACTIVE_TASK` agora só entrega a tarefa quando `state.status === "TAB_OPENED"`, transitando imediatamente para `"INJECTING_PROMPT"` para evitar reexecução em caso de reload da aba.

2. **Content Script (`extension/content/promptInjector.js` e `extension/content/content.js`)**:
   - Removido o disparo complementar incondicional de tecla `Enter` após o clique bem-sucedido no botão de envio em `injectAndSubmitPrompt`, evitando submissão dupla na UI do Gemini (mantendo o fallback `Enter` quando nenhum botão pronto é encontrado).

3. **Backend (`backend/app/services.py`)**:
   - Adicionado `AND status != 'concluida'` na cláusula `WHERE` de `concluir_tarefa` para impedir sobrescrita de relatório de tarefa já concluída.

## Verificação

- `.venv/bin/pytest -q`: 26 passed (incluindo novo teste contra sobrescrita de `/concluir-tarefa`).
- `node --test extension/tests/*.test.js`: 97 passed (incluindo novos testes de `GET_ACTIVE_TASK` e lock de `handlePollTick`).
