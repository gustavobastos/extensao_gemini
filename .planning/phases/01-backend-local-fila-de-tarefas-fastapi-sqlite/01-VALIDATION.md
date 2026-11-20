---
phase: 1
slug: backend-local-fila-de-tarefas-fastapi-sqlite
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-11-20
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest 8.3+ com pytest-asyncio e httpx |
| **Config file** | `backend/tests/conftest.py` (Wave 0 cria) |
| **Quick run command** | `pytest backend/tests/test_api.py -v` |
| **Full suite command** | `pytest -v` |
| **Estimated runtime** | ~2 segundos |

---

## Sampling Rate

- **After every task commit:** Run `pytest backend/tests/test_api.py -v`
- **After every plan wave:** Run `pytest -v`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 5 segundos

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | API-01 | — | N/A | unit | `python -c "import fastapi, aiosqlite, pydantic; print('Deps OK')"` | ❌ W0 | ⬜ pending |
| 01-01-02 | 01 | 1 | API-01 | T-01-01 | Banco inicializa com WAL mode e tabela tarefas sem race condition | unit | `pytest backend/tests/test_api.py -k test_database_init` | ❌ W0 | ⬜ pending |
| 01-02-01 | 02 | 2 | API-02 | T-01-02 | Payload com prompt vazio rejeitado com 422 | integration | `pytest backend/tests/test_api.py -k test_tarefas_crud` | ❌ W0 | ⬜ pending |
| 01-02-02 | 02 | 2 | API-03 | T-01-03 | `GET /proxima-tarefa` atômico; concluir e falhar alteram status corretamente | integration | `pytest backend/tests/test_api.py -k test_extension_endpoints` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/requirements.txt` — dependências essenciais instaladas (`fastapi`, `uvicorn`, `pydantic`, `aiosqlite`, `pytest`, `pytest-asyncio`, `httpx`)
- [ ] `backend/tests/conftest.py` — fixtures com client HTTP assíncrono e banco SQLite isolado para testes
- [ ] `backend/tests/test_api.py` — stubs iniciais cobrindo requisitos API-01, API-02 e API-03

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Inicialização real do servidor Uvicorn | API-01 | Validação de inicialização no socket real de porta 5000 | Iniciar `python backend/run.py` e acessar `http://localhost:5000/docs` no navegador |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 5s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
