# Walking Skeleton — Gemini Web Deep Research Bridge

**Phase:** 1 (Backend Local & Fila de Tarefas)  
**Generated:** 2026-11-20  

## Capability Proven End-to-End

> Um cliente ou script local consegue enfileirar uma pesquisa via `POST /tarefas` no backend FastAPI (`localhost:5000`), a tarefa é persistida em banco SQLite em modo WAL, atribuída atomicamente a um consumidor via `GET /proxima-tarefa`, concluída com relatório Markdown estruturado via `POST /concluir-tarefa`, e o resultado é consultado com integridade total via `GET /tarefas/{id}`.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Backend Framework | FastAPI (0.115+) + Uvicorn | Alto desempenho assíncrono (ASGI), documentação Swagger nativa e serialização veloz com Pydantic v2 |
| Data Persistence | SQLite3 local com `aiosqlite` | Sem dependências externas ou daemons adicionais (Redis/Postgres); modo WAL garante concorrência sem bloqueio |
| Concurrency Control | Transações atômicas `BEGIN IMMEDIATE` | Garante que `GET /proxima-tarefa` nunca entregue a mesma tarefa pendente para duas abas ou workers concorrentes |
| Schema Validation | Pydantic v2 (`BaseModel`) | Validação estrita de contratos de payload e erro uniforme 422 |
| Test Framework | `pytest` + `pytest-asyncio` + `httpx` | Testes automatizados rápidos e isolados usando banco SQLite temporário |
| Directory Layout | Modular `backend/app/` e `backend/tests/` | Separação clara entre camada HTTP, schemas e serviço de persistência |

## Stack Touched in Phase 1

- [x] Project scaffold (Python modular structure, `requirements.txt`, script de inicialização `run.py`)
- [x] Routing — rotas REST `/tarefas`, `/tarefas/{id}`, `/proxima-tarefa`, `/concluir-tarefa`, `/falha-tarefa`
- [x] Database — leitura e escrita atômica no SQLite com tabela `tarefas` e índices de status/timestamp
- [x] Extension Interface — endpoints com suporte a CORS para consumo futuro pelo Service Worker MV3
- [x] Deployment / Execution — inicialização local padronizada via `python -m backend.run` em `http://localhost:5000`

## Out of Scope (Deferred to Later Slices)

- Extensão Chrome Manifest V3 e Content Script DOM (Fases 2, 3 e 4)
- Automação de interface web no `gemini.google.com` (Fase 3)
- Mecanismo de timeout automático para tarefas em progresso (Fase 5)
- Interface gráfica Web / Dashboard (v2)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- **Phase 2:** Fundação da Extensão Chrome MV3 & Conexão Localhost (polling do Service Worker conectando a este backend).
- **Phase 3:** Automação DOM no Gemini Web & Aprovação de Plano (injeção de prompt e clique no plano).
- **Phase 4:** Monitoramento Contínuo, Extração de Markdown & Entrega (conversão Turndown e entrega em `POST /concluir-tarefa`).
- **Phase 5:** Resiliência, Tratamento de Falhas & Validação End-to-End (mitigações e reporte em `POST /falha-tarefa`).
