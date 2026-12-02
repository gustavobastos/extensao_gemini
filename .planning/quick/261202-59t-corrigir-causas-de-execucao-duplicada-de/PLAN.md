---
phase: quick
plan: 261202-59t
type: execute
wave: 1
depends_on: []
files_modified:
  - extension/background/background.js
  - extension/content/promptInjector.js
  - extension/content/orchestrator.js
  - extension/content/content.js
  - backend/app/services.py
  - extension/tests/background.test.js
  - extension/tests/prompt_injector.test.js
  - backend/tests/test_api.py
autonomous: true
must_haves:
  truths:
    - "Chamadas concorrentes a GET_ACTIVE_TASK no Service Worker entregam a tarefa no máximo uma vez"
    - "handlePollTick não puxa nova tarefa quando activeTaskId existe sem activeTabId"
    - "injectAndSubmitPrompt dispara apenas um clique efetivo no botão de envio"
    - "Content script possui guarda de reentrância na inicialização automática"
    - "POST /tarefas não duplica tarefas já pendentes ou em_progresso com o mesmo prompt"
  artifacts:
    - path: "extension/background/background.js"
      provides: "Mutex em GET_ACTIVE_TASK e proteção contra fallthrough sem activeTabId"
    - path: "extension/content/promptInjector.js"
      provides: "Clique único no botão de envio sem disparo redundante em múltiplos alvos"
    - path: "extension/content/orchestrator.js"
      provides: "Guarda window.__geminiBridgeAutomationStarted na inicialização automática"
    - path: "backend/app/services.py"
      provides: "Deduplicação atômica em criar_tarefa para prompts ativos"
  key_links:
    - from: "extension/content/orchestrator.js"
      to: "extension/content/content.js"
      via: "esbuild bundle"
---

<objective>
Corrigir todas as causas identificadas de execução e criação duplicada de tarefas na extensão Chrome e no backend FastAPI.
</objective>

<tasks>

<task type="auto">
  <name>Task 1: Blindar Service Worker e Content Script contra execuções duplicadas</name>
  <files>
    extension/background/background.js
    extension/content/promptInjector.js
    extension/content/orchestrator.js
    extension/content/content.js
  </files>
  <action>
    1. Em `extension/background/background.js`:
       - Adicionar lock em cadeia (`taskClaimLock`) para serializar o processamento de `GET_ACTIVE_TASK` em `handleRuntimeMessage`, re-lendo o estado dentro do lock antes de transicionar `TAB_OPENED` -> `INJECTING_PROMPT`.
       - Em `handlePollTick`, caso `state.activeTaskId` esteja definido mas `state.activeTabId` esteja ausente/nulo, reportar falha `INVALID_ACTIVE_STATE`, limpar o estado ativo e retornar sem chamar `fetchNextTask()`.
    2. Em `extension/content/promptInjector.js`:
       - Em `injectAndSubmitPrompt`, selecionar apenas um alvo clicável principal (`resolveClickableTarget(liveSendBtn) || liveSendBtn`) e disparar exatamente um clique (`primaryTarget.click()` quando disponível, ou `MouseEvent("click")` como fallback), evitando múltiplos eventos `click` borbulhando entre `<button>` e `<gem-icon-button>`.
    3. Em `extension/content/orchestrator.js`:
       - Adicionar guarda `window.__geminiBridgeAutomationStarted` no bloco de inicialização automática para evitar reexecução na mesma página.
       - Recompilar `extension/content/content.js` via `esbuild`.
  </action>
  <verify>node --test extension/tests/*.test.js</verify>
  <done>Todos os testes da extensão passam e nenhum clique ou entrega de tarefa ocorre em duplicidade.</done>
</task>

<task type="auto">
  <name>Task 2: Adicionar deduplicação de tarefas ativas no backend e cobrir com testes</name>
  <files>
    backend/app/services.py
    backend/tests/test_api.py
    extension/tests/background.test.js
    extension/tests/prompt_injector.test.js
  </files>
  <action>
    1. Em `backend/app/services.py` (`criar_tarefa`):
       - Usar `BEGIN IMMEDIATE;` e verificar se já existe tarefa com o mesmo `prompt` e `status IN ('pendente', 'em_progresso')`. Se existir, retornar a tarefa existente em vez de inserir uma duplicata.
    2. Adicionar testes automatizados:
       - `extension/tests/background.test.js`: chamadas concorrentes a `GET_ACTIVE_TASK` entregam a tarefa apenas uma vez; `handlePollTick` com `activeTaskId` sem `activeTabId` não busca nova tarefa.
       - `extension/tests/prompt_injector.test.js`: `injectAndSubmitPrompt` dispara exatamente 1 evento `click` mesmo com botão envolvido por `gem-icon-button`.
       - `backend/tests/test_api.py`: `POST /tarefas` com mesmo prompt enquanto `pendente` ou `em_progresso` retorna a mesma tarefa sem duplicar; após `concluida`/`falha`, permite criar nova tarefa.
  </action>
  <verify>./.venv/bin/pytest && node --test extension/tests/*.test.js</verify>
  <done>Todas as suítes (27+ pytest e 101+ node tests) passam sem falhas.</done>
</task>

</tasks>
