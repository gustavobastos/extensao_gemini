---
phase: quick
plan: 261126-wao
type: execute
wave: 1
depends_on: []
files_modified:
  - extension/background/background.js
  - extension/content/promptInjector.js
  - extension/content/content.js
  - backend/app/services.py
  - extension/tests/background.test.js
  - backend/tests/test_api.py
autonomous: true
must_haves:
  truths:
    - "GET_ACTIVE_TASK só entrega a tarefa para a aba autorizada (sender.tab.id === activeTabId) e apenas uma vez (status === TAB_OPENED -> INJECTING_PROMPT)"
    - "handlePollTick possui lock em memória impedindo execuções concorrentes"
    - "injectAndSubmitPrompt não dispara Enter incondicionalmente após clicar no botão de envio"
    - "concluir_tarefa no backend não sobrescreve tarefa já concluída"
---

# Quick Plan 261126-wao: Evitar execução duplicada da mesma tarefa

## Tasks

1. **Proteger Service Worker contra entrega duplicada e concorrência de polling**
   - Files: `extension/background/background.js`, `extension/tests/background.test.js`
   - Action: Adicionar lock `isPolling` em `handlePollTick()`; restringir `GET_ACTIVE_TASK` (e mensagens de ciclo de vida) a `sender.tab.id === state.activeTabId` e `status === "TAB_OPENED"`, transitando imediatamente para `"INJECTING_PROMPT"`.

2. **Remover disparo duplo de Enter após clique no botão de envio e atualizar bundle**
   - Files: `extension/content/promptInjector.js`, `extension/content/content.js`
   - Action: Remover o disparo complementar incondicional de `Enter` após o clique no botão de envio em `injectAndSubmitPrompt` (mantendo o fallback `Enter` quando não há botão) e regerar `extension/content/content.js` com `esbuild`.

3. **Impedir sobrescrita de tarefa já concluída no backend**
   - Files: `backend/app/services.py`, `backend/tests/test_api.py`
   - Action: Adicionar `AND status != 'concluida'` na cláusula `WHERE` de `concluir_tarefa` e cobrir com teste unitário.
