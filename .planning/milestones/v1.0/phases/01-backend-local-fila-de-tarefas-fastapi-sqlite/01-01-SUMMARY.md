---
phase: 01-backend-local-fila-de-tarefas-fastapi-sqlite
plan: 01
subsystem: api
tags: [fastapi, sqlite, aiosqlite, pydantic, wal, uvicorn, pytest]

# Dependency graph
requires: []
provides:
  - Servidor FastAPI com lifespan e CORS liberado para extensões e localhost
  - Conexão SQLite assíncrona com aiosqlite em modo WAL e tabela tarefas
  - Schemas Pydantic TarefaCreate e TarefaResponse com validação estrita
  - Endpoints REST POST /tarefas, GET /tarefas/{id} e GET /health
  - Suíte de testes automatizados com pytest e httpx AsyncClient
affects:
  - 01-02-PLAN.md
  - Extensão Chrome MV3

# Tech tracking
tech-stack:
  added:
    - fastapi
    - uvicorn
    - pydantic
    - aiosqlite
    - httpx
    - pytest
    - pytest-asyncio
  patterns:
    - Lifespan context manager para inicialização do banco SQLite
    - PRAGMA journal_mode=WAL para concorrência sem bloqueio de leituras
    - UUID4 em string e timestamps ISO-8601 em UTC

key-files:
  created:
    - backend/requirements.txt
    - backend/app/__init__.py
    - backend/app/config.py
    - backend/app/database.py
    - backend/app/models.py
    - backend/app/services.py
    - backend/app/main.py
    - backend/run.py
    - backend/tests/__init__.py
    - backend/tests/conftest.py
    - backend/tests/test_api.py
    - pytest.ini
    - .gitignore

key-decisions:
  - "Utilização de SQLite em modo WAL (PRAGMA journal_mode=WAL) com busy_timeout=5000 para evitar bloqueios concorrentes"
  - "CORS permissivo configurado no FastAPI para suportar origens de extensões chrome-extension://*"
  - "Adição de pytest.ini com pythonpath=. e asyncio_default_fixture_loop_scope=function para execução limpa de testes"

patterns-established:
  - "Rotas assíncronas delegando operações de banco para camada de serviços"
  - "Fixtures de teste com isolamento de banco SQLite em tmp_path"

requirements-completed:
  - API-01
  - API-02

# Metrics
duration: 8min
completed: 2026-11-20
---

# Phase 01: Plan 01 Summary

**Backend FastAPI estruturado com SQLite em modo WAL e endpoints de enfileiramento e consulta de tarefas validados por testes de integração.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-11-20T14:49:00Z
- **Completed:** 2026-11-20T14:51:20Z
- **Tasks:** 3
- **Files modified:** 13

## Accomplishments
- Estruturação completa do projeto Python com gerenciador de ambiente virtual e dependências declaradas em `backend/requirements.txt`.
- Banco de dados SQLite assíncrono com `aiosqlite`, modo WAL (`PRAGMA journal_mode=WAL;`), índices de busca e tabela `tarefas` com verificação de status.
- Endpoints `POST /tarefas` (criação com status `pendente` e UUID4) e `GET /tarefas/{id}` (busca e serialização) implementados com Pydantic v2.
- 5 testes automatizados de integração cobrindo fluxos de sucesso, validação 422 e recurso inexistente 404 passando em 0.04s.

## Task Commits

Each task was committed atomically:

1. **Task 1: Estruturação do projeto, dependências e inicialização do banco SQLite com modo WAL** - `594626f` (feat)
2. **Task 2: Schemas Pydantic, serviços de fila e endpoints POST /tarefas e GET /tarefas/{id}** - `b6bb28e` (feat)
3. **Task 3: Fixtures e suíte de testes de integração para criação e consulta de tarefas** - `f9dbcf8` (test)

## Files Created/Modified
- `backend/requirements.txt` - Especificação de dependências do backend
- `backend/app/__init__.py` - Inicializador do pacote
- `backend/app/config.py` - Configurações de porta, host e path do SQLite
- `backend/app/database.py` - Conexão aiosqlite, pragmas WAL e DDL da tabela `tarefas`
- `backend/app/models.py` - Schemas Pydantic v2 (`TarefaCreate`, `TarefaResponse`, `Fonte`)
- `backend/app/services.py` - Funções assíncronas `criar_tarefa` e `obter_tarefa_por_id`
- `backend/app/main.py` - Instância FastAPI, lifespan, CORS e rotas HTTP
- `backend/run.py` - Ponto de entrada Uvicorn para execução local
- `backend/tests/__init__.py` - Inicializador do pacote de testes
- `backend/tests/conftest.py` - Fixtures pytest para banco temporário e cliente HTTP assíncrono
- `backend/tests/test_api.py` - Testes de integração de `health`, criação e consulta
- `pytest.ini` - Configurações do pytest
- `.gitignore` - Ignora `.venv`, bancos SQLite e caches

## Decisions Made
- Definido `asyncio_default_fixture_loop_scope = function` no `pytest.ini` para compatibilidade com versões recentes de pytest-asyncio.
- CORS habilitado para todas as origens para suportar chamadas da extensão (`chrome-extension://*`).

## Deviations from Plan
- Adicionado `pytest.ini` para assegurar que `pythonpath = .` resolva os imports de `backend` automaticamente ao rodar testes na raiz do projeto.

## Verification Results
- `pytest backend/tests/test_api.py -v`: 5 passed in 0.04s.
