---
phase: 2
slug: funda-o-da-extens-o-chrome-mv3-conex-o-localhost
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-11-20
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 9.x (Python) + node:test (Node.js 20+) |
| **Config file** | `pytest.ini` / `extension/tests/` |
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
| 02-01-01 | 01 | 1 | EXT-01 | T-02-01 | Permissões mínimas de host restritas a localhost e gemini.google.com | unit / schema | `source .venv/bin/activate && pytest backend/tests/test_extension_manifest.py` | ❌ W0 | ⬜ pending |
| 02-01-02 | 01 | 1 | EXT-01 | T-02-02 | State manager e API client encapsulam erros de rede e sanitizam chaves do storage | unit | `node --test extension/tests/api_state.test.js` | ❌ W0 | ⬜ pending |
| 02-02-01 | 02 | 2 | EXT-02 | T-02-03 | Alarme não sobrepõe tarefas se uma já estiver em progresso no storage | unit | `node --test extension/tests/background.test.js` | ❌ W0 | ⬜ pending |
| 02-02-02 | 02 | 2 | EXT-03 | T-02-04 | Aba aberta em background (active: false); fechamento prematuro reporta falha | unit / integration | `node --test extension/tests/tab_lifecycle.test.js` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `extension/tests/mocks/chrome.js` — mock completo das APIs `chrome.alarms`, `chrome.storage.local`, `chrome.tabs`, `chrome.runtime`
- [ ] `backend/tests/test_extension_manifest.py` — validação de conformidade do `manifest.json` com especificações MV3
- [ ] `extension/tests/api_state.test.js` — stubs e testes unitários para módulos de storage e fetch API
- [ ] `extension/tests/background.test.js` — testes unitários para agendamento de alarmes e polling
- [ ] `extension/tests/tab_lifecycle.test.js` — testes de ciclo de vida de abas do Gemini Web

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Carregamento unpacked no Chrome | EXT-01 | O Chrome requer ação de UI para carregar extensão em modo desenvolvedor | Acessar `chrome://extensions`, ativar "Developer mode", clicar "Load unpacked", selecionar pasta `extension/` e verificar ausência de erros |
| Abertura visual de aba em background | EXT-03 | Verificação visual de que a aba não rouba foco da janela ativa | Com o Chrome aberto e o backend rodando, enfileirar tarefa e constatar que a aba abre sem focar |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 2s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-11-20
