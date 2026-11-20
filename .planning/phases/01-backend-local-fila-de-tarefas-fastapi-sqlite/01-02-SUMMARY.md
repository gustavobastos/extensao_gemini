---
phase: 01-backend-local-fila-de-tarefas-fastapi-sqlite
plan: 02
subsystem: api
tags: [fastapi, sqlite, queue, extension, polling, atomic-transactions, pydantic]

# Dependency graph
requires:
  - phase: 01-01
    provides: Estrutura base do FastAPI, SQLite com WAL e endpoints /tarefas
provides:
  - Endpoint GET /proxima-tarefa com transição de status atômica (BEGIN IMMEDIATE) para em_progresso
  - Endpoint POST /concluir-tarefa persistindo relatório Markdown e fontes citadas
  - Endpoint POST /falha-tarefa para reporte de erros e códigos de falha
  - Schemas Pydantic ConcluirTarefaRequest, FalhaTarefaRequest e ProximaTarefaResponse
  - Suíte de 11 testes cobrindo todo o ciclo de vida (pendente -> em_progresso -> concluida/falha)
affects:
  - Extensão Chrome MV3 (Phase 2 em diante)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Transação atômica SQLite BEGIN IMMEDIATE para polling FIFO seguro sem race conditions
    - Serialização de listas de objetos Fonte em JSON no banco SQLite
    - Tratamento explícito de fila vazia com 200 OK e {"tarefa": null}

key-files:
  created: []
  modified:
    - backend/app/models.py
    - backend/app/services.py
    - backend/app/main.py
    - backend/tests/test_api.py

key-decisions:
  - "Lock atômico via BEGIN IMMEDIATE no SQLite na seleção da próxima tarefa para prevenir duplicidade entre consumidores"
  - "Padronização de resposta de fila vazia em GET /proxima-tarefa como HTTP 200 com {'tarefa': null}"
  - "Serialização JSON de fontes estruturadas permitindo metadados ricos (titulo, url)"

patterns-established:
  - "Transições de estado seguras com validação de rowcount e rollback em caso de inconsistência"

requirements-completed:
  - API-03

# Metrics
duration: 7min
completed: 2026-11-20
---

# Phase 01: Plan 02 Summary

**Endpoints de integração para a Extensão Chrome (/proxima-tarefa, /concluir-tarefa, /falha-tarefa) implementados com transações atômicas BEGIN IMMEDIATE e testados ponta a ponta.**

## Performance

- **Duration:** 7 min
- **Started:** 2026-11-20T14:52:00Z
- **Completed:** 2026-11-20T14:53:15Z
- **Tasks:** 3
- **Files modified:** 4

## Accomplishments
- Implementação dos modelos Pydantic `ConcluirTarefaRequest`, `FalhaTarefaRequest` e `ProximaTarefaResponse`.
- Serviço de consumo atômico `obter_proxima_tarefa` usando `BEGIN IMMEDIATE` no SQLite, garantindo que tarefas pendentes sejam transicionadas para `em_progresso` em ordem FIFO sem colisão.
- Endpoints REST `GET /proxima-tarefa`, `POST /concluir-tarefa` e `POST /falha-tarefa` integrados com CORS aberto para chamadas da extensão do navegador.
- Suíte completa de 11 testes automatizados cobrindo fila vazia, ordem FIFO, persistência de relatório e fontes, formatação de códigos de erro e 404 em tarefas inexistentes.

## Task Commits

Each task was committed atomically:

1. **Task 1: Schemas Pydantic para os endpoints da extensão e serviço de transição atômica de estados** - `4657c1d` (feat)
2. **Task 2: Implementação dos endpoints REST /proxima-tarefa, /concluir-tarefa e /falha-tarefa** - `3608481` (feat)
3. **Task 3: Testes automatizados do ciclo completo de vida da tarefa e cenários de borda** - `2a34ae7` (test)

## Files Created/Modified
- `backend/app/models.py` - Adicionados schemas de requisição e resposta da extensão
- `backend/app/services.py` - Implementadas funções `obter_proxima_tarefa`, `concluir_tarefa` e `falhar_tarefa`
- `backend/app/main.py` - Rotas `/proxima-tarefa`, `/concluir-tarefa` e `/falha-tarefa`
- `backend/tests/test_api.py` - 6 novos testes de integração adicionados

## Decisions Made
- Utilização de `BEGIN IMMEDIATE` em `obter_proxima_tarefa` assegurando exclusividade de escrita antes de alterar o status para `em_progresso`.
- Retorno de `{"tarefa": null}` com código HTTP 200 quando não houver tarefas pendentes, facilitando o polling pelo service worker da extensão.

## Deviations from Plan
- None - plan executed exactly as written.

## Verification Results
- `pytest backend/tests/test_api.py -v`: 11 passed in 0.11s.
