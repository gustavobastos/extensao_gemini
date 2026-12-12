---
phase: quick
plan: 261202-8x2
subsystem: extension
tags: [deduplication, lock, service-worker, content-script, prompt-injector]
provides:
  - "Trava persistente dispatchedTaskIds no Service Worker (handlePollTick e GET_ACTIVE_TASK)"
  - "Estado intermediário OPENING_TAB antes de openGeminiTab() para evitar corrida"
  - "Trava de submissão por tarefa/prompt no orchestrator e por documento/prompt no promptInjector"
affects:
  - extension/background/state.js
  - extension/background/background.js
  - extension/content/orchestrator.js
  - extension/content/promptInjector.js
  - extension/content/content.js
status: complete
completed: 2026-12-02
---

# Quick Task 261202-8x2: Trava contra chamadas duplicadas ao Gemini com o mesmo prompt

## Resumo das Alterações
- **Service Worker (`extension/background/state.js`, `extension/background/background.js`)**:
  - Adicionado histórico persistente `dispatchedTaskIds` (últimas 100 tarefas) no `chrome.storage.local`, preservado mesmo após `clearActiveTaskState()`.
  - `handlePollTick()` agora grava `status: "OPENING_TAB"` antes de abrir a aba e bloqueia qualquer tarefa cujo `id` já conste em `dispatchedTaskIds`.
  - `GET_ACTIVE_TASK` verifica `dispatchedTaskIds` antes de entregar a tarefa e registra o `taskId` atomicamente ao transicionar para `INJECTING_PROMPT`.
- **Content Script (`extension/content/orchestrator.js`, `extension/content/promptInjector.js`, `extension/content/content.js`)**:
  - Adicionada trava `submittedKeysByDoc` (`WeakMap`) em `runContentAutomation` bloqueando re-execução da mesma tarefa ou mesmo prompt no mesmo documento, além de `window.__geminiBridgePromptSubmitted` impedindo reset da guarda após envio.
  - Adicionada trava `submittedPromptsByDoc` (`WeakMap`) em `injectAndSubmitPrompt` impedindo dupla injeção/envio do mesmo prompt normalizado no mesmo documento.
  - Recompilado `extension/content/content.js` via `esbuild`.
