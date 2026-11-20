---
phase: 5
slug: resili-ncia-tratamento-de-falhas-valida-o-end-to-end
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-11-20
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | node:test (Node.js 20+ built-in) + pytest 9.x (Python) |
| **Config file** | `extension/tests/` / `pytest.ini` |
| **Quick run command** | `node --test extension/tests/*.test.js` |
| **Full suite command** | `.venv/bin/pytest backend/tests/ && node --test extension/tests/*.test.js` |
| **Estimated runtime** | ~2 seconds |

---

## Sampling Rate

- **After every task commit:** Run `node --test extension/tests/*.test.js`
- **After every plan wave:** Run `.venv/bin/pytest backend/tests/ && node --test extension/tests/*.test.js`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 3 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 1 | REL-02 | T-05-01 | Intercepta redirecionamentos para `accounts.google.com` no Service Worker via `chrome.tabs.onUpdated` e ausência de auth no content script, reportando `AUTH_REQUIRED`, fechando a aba e resetando o estado | integration | `node --test extension/tests/e2e_resilience.test.js` | ❌ W0 | ⬜ pending |
| 05-01-02 | 01 | 1 | REL-01 | T-05-02 | Detecta timeouts no DOM (plano e pesquisa) e dispara watchdog no Service Worker para tarefas zumbis com reporte de erro e liberação atômica da fila | integration | `node --test extension/tests/e2e_resilience.test.js` | ❌ W0 | ⬜ pending |
| 05-01-03 | 01 | 1 | REL-01 / REL-02 | T-05-03 | Validação E2E automatizada simulando ciclo completo de vida (sucesso, falha por login e falha por timeout) persistindo no banco e liberando a fila | e2e | `.venv/bin/pytest backend/tests/test_e2e_integration.py` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `extension/tests/e2e_resilience.test.js` — testes cobrindo navegação para accounts.google.com, auth detection, timeouts de plano/pesquisa, watchdog do SW e retries de API
- [ ] `backend/tests/test_e2e_integration.py` — testes de integração backend cobrindo ciclo de vida de tarefas com simulação da extensão reportando erros e sucessos

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Execução real ponta-a-ponta no Chrome com Gemini Web autenticado | REL-01, REL-02 | Validação com cookies reais e sessão de usuário do Google | Seguir roteiro em `E2E_RUNBOOK.md` disparando tarefa com a extensão carregada no navegador |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 3s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-11-20
