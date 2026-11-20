# Phase 5: Plan 01 Summary
**Resiliência, Tratamento de Falhas & Validação End-to-End**

## Overview
- **Phase:** 05-resili-ncia-tratamento-de-falhas-valida-o-end-to-end
- **Plan:** 01
- **Status:** Complete
- **Requirements Satisfied:** REL-01, REL-02
- **Completed Date:** 2026-11-20

## Summary of Accomplishments
1. **Detecção Unificada de Autenticação & Redirecionamentos (REL-02):**
   - Implementado listener `chrome.tabs.onUpdated` no Service Worker (`handleTabUpdated`) que intercepta navegações da aba da tarefa ativa para `accounts.google.com`.
   - Ao detectar deslogamento ou redirecionamento para login do Google, a extensão notifica imediatamente `POST /falha-tarefa` com o código `AUTH_REQUIRED`, fecha a aba do navegador e reseta o estado interno para `IDLE`.
   - O handler de mensagens `AUTH_REQUIRED` recebido do Content Script (`authDetector.js`) agora também fecha a aba aberta preventivamente.

2. **Watchdog de Timeouts Globais & Heartbeats (REL-01):**
   - Configurado tempo limite máximo global de execução (`MAX_TASK_DURATION_MS = 35min`) e tempo de tolerância para ausência de heartbeats (`HEARTBEAT_TIMEOUT_MS = 3min`).
   - `handlePollTick` atua como watchdog contínuo: se uma tarefa ativa ultrapassar o tempo global ou passar 3 minutos sem emitir heartbeats durante `RESEARCH_IN_PROGRESS`, ela é abortada com `TASK_TIMEOUT` ou `HEARTBEAT_TIMEOUT`, a aba travada é fechada e a fila do backend é liberada para novos processamentos.
   - O campo `lastHeartbeatAt` é mantido e persistido no `DEFAULT_STATE` e atualizado dinamicamente nos eventos de progresso e aprovação de plano.

3. **Política Defensiva de Retries de Rede com Backoff Exponencial:**
   - Adicionada a função utilitária `fetchWithRetry` com retries exponenciais e controle de timeout via `AbortController`.
   - Chamadas críticas de reporte (`reportTaskFailure` e `completeTask`) toleram oscilações temporárias ou erros 5xx do servidor local, garantindo integridade no envio do relatório final e no desbloqueio da fila.

4. **Testes de Integração E2E & Roteiro Operacional:**
   - Criado `backend/tests/test_e2e_integration.py` validando os fluxos completos de:
     - Ciclo de sucesso (criação -> consumo atômico -> entrega do Markdown + fontes -> consulta final).
     - Ciclo de falha de autenticação (`AUTH_REQUIRED`) com liberação para tarefas subsequentes.
     - Ciclo de timeout (`TASK_TIMEOUT`) com desobstrução da fila.
   - Criada a suíte `extension/tests/e2e_resilience.test.js` com testes unitários e de integração mockando todos os cenários de falha, watchdog e retries.
   - Elaborado o guia operacional `E2E_RUNBOOK.md` documentando passo a passo a instalação, comandos curl, testes de resiliência e inspeção visual no Chrome com sessão real do Google.

## Verification & Test Results
- **Extensão (Node.js test runner):** 75 testes em 9 suítes passando (0 falhas)
  - `node --test extension/tests/*.test.js`
- **Backend (Pytest):** 20 testes passando (0 falhas)
  - `.venv/bin/pytest backend/tests/`

## Files Modified & Created
- `extension/background/config.js` — Constantes de watchdog (`MAX_TASK_DURATION_MS`, `HEARTBEAT_TIMEOUT_MS`) e retries
- `extension/background/state.js` — Default e reset de `lastHeartbeatAt`
- `extension/background/api.js` — Implementação de `fetchWithRetry` em `reportTaskFailure` e `completeTask`
- `extension/background/background.js` — Listener `chrome.tabs.onUpdated`, export `handleTabUpdated`, fechamento de aba em auth error e watchdog em `handlePollTick`
- `extension/tests/mocks/chrome.js` — Mock de `chrome.tabs.onUpdated`
- `extension/tests/api_state.test.js` — Atualização para novo schema de estado com `lastHeartbeatAt`
- `extension/tests/e2e_resilience.test.js` — Nova suíte de testes de resiliência, redirects e watchdog
- `backend/tests/test_e2e_integration.py` — Testes E2E de ciclo de vida e recuperação na API FastAPI
- `E2E_RUNBOOK.md` — Guia operacional para execução e validação ao vivo
