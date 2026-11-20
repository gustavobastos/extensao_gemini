---
phase: 3
slug: automa-o-dom-no-gemini-web-aprova-o-de-plano
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-11-20
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | node:test (Node.js 20+ built-in) + pytest 9.x (Python) |
| **Config file** | `extension/tests/` / `pytest.ini` |
| **Quick run command** | `node --test extension/tests/*.test.js` |
| **Full suite command** | `source .venv/bin/activate && pytest backend/tests/ && node --test extension/tests/*.test.js` |
| **Estimated runtime** | ~1 second |

---

## Sampling Rate

- **After every task commit:** Run `node --test extension/tests/*.test.js`
- **After every plan wave:** Run `source .venv/bin/activate && pytest backend/tests/ && node --test extension/tests/*.test.js`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 2 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | DOM-01 | T-03-01 | Detecção segura de sessão: identifica logout / redirecionamento sem enviar credenciais ou travar | unit | `node --test extension/tests/auth_detector.test.js` | ❌ W0 | ⬜ pending |
| 03-01-02 | 01 | 1 | DOM-02 | T-03-02 | Seleção da ferramenta Deep Research resiliente a idioma (PT/EN) e mudanças de classes CSS | unit | `node --test extension/tests/tool_selector.test.js` | ❌ W0 | ⬜ pending |
| 03-02-01 | 02 | 2 | DOM-03 | T-03-03 | Injeção sintética via InputEvent preservando sanitização e sincronização reativa com framework | unit | `node --test extension/tests/prompt_injector.test.js` | ❌ W0 | ⬜ pending |
| 03-02-02 | 02 | 2 | DOM-04 | T-03-04 | MutationObserver com timeout defensivo e clique autônomo no botão de confirmação do plano | unit | `node --test extension/tests/plan_approver.test.js` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `extension/tests/mocks/dom.js` — mock in-memory de elementos DOM, `document`, `MutationObserver` e `InputEvent` para ambiente Node.js
- [ ] `extension/tests/auth_detector.test.js` — stubs e testes unitários para verificação de auth/login
- [ ] `extension/tests/tool_selector.test.js` — testes para localização e ativação do Deep Research
- [ ] `extension/tests/prompt_injector.test.js` — testes para inserção sintética de texto e clique de envio
- [ ] `extension/tests/plan_approver.test.js` — testes de observação e clique no botão de aprovação de plano

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Execução real na aba aberta do Gemini Web | DOM-01 a DOM-04 | Requer conta Google autenticada em ambiente de navegador real | Abrir o Chrome com a extensão carregada e usuário logado no Gemini, enfileirar tarefa no backend e verificar injeção visual e aprovação do plano |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 2s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-11-20
