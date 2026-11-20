---
phase: 4
slug: monitoramento-cont-nuo-extra-o-de-markdown-entrega
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-11-20
---

# Phase 4 — Validation Strategy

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
| 04-01-01 | 01 | 1 | DOM-05 | T-04-01 | Monitoramento assíncrono resiliente a longos tempos de geração (5-20 min), detecção de fim de streaming sem vazamento de timers | unit | `node --test extension/tests/research_monitor.test.js` | ❌ W0 | ⬜ pending |
| 04-01-02 | 01 | 1 | DOM-06 | T-04-02 | Conversão precisa de HTML para Markdown via Turndown isolado, expurgando elementos de UI e scripts maliciosos | unit | `node --test extension/tests/markdown_converter.test.js` | ❌ W0 | ⬜ pending |
| 04-02-01 | 02 | 2 | DOM-07 | T-04-03 | Extração estruturada e sanitização de fontes externas (http/https apenas, deduplicação e descarte de URLs internas) | unit | `node --test extension/tests/source_extractor.test.js` | ❌ W0 | ⬜ pending |
| 04-02-02 | 02 | 2 | API-03 / EXT-03 | T-04-04 | Envio completo de relatório e fontes para o backend local com fechamento seguro de aba e reset de estado | integration | `node --test extension/tests/content_delivery.test.js` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `extension/tests/research_monitor.test.js` — testes unitários para detecção de progresso, parada e término
- [ ] `extension/tests/markdown_converter.test.js` — testes para conversão HTML para Markdown e sanitização de UI
- [ ] `extension/tests/source_extractor.test.js` — testes para extração e deduplicação de fontes
- [ ] `extension/tests/content_delivery.test.js` — testes de integração entre content script, service worker e delivery

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Execução real de 15 minutos no Gemini Web | DOM-05 | Depende de login real do usuário e processamento em nuvem do Google | Disparar pesquisa real com extensão carregada no Chrome e verificar persistência sem timeout |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 2s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-11-20
