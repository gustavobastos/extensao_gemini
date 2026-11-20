# Phase 1: Backend Local & Fila de Tarefas (FastAPI + SQLite) - Research

**Researched:** 2026-11-20  
**Domain:** Python FastAPI / SQLite3 / Asynchronous REST API / Task Queue  
**Confidence:** HIGH  

<user_constraints>
## User Constraints (from CONTEXT.md)

No user constraints - all decisions at the agent's discretion.
</user_constraints>

<architectural_responsibility_map>
## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Enfileiramento de pesquisas (`POST /tarefas`) | API/Backend | Database/Storage | Recebe requisições de clientes externos, valida payload e persiste no SQLite com status `pendente` |
| Consulta de status e relatório (`GET /tarefas/{id}`) | API/Backend | Database/Storage | Permite ao cliente acompanhar o progresso e ler o relatório em Markdown gerado |
| Atribuição atômica de tarefa (`GET /proxima-tarefa`) | API/Backend | Database/Storage | Transição atômica de `pendente` para `em_progresso` para evitar condições de corrida com a extensão |
| Conclusão de tarefa (`POST /concluir-tarefa`) | API/Backend | Database/Storage | Registra o relatório Markdown e fontes enviados pela extensão, marcando status `concluida` |
| Falha de tarefa (`POST /falha-tarefa`) | API/Backend | Database/Storage | Registra códigos de erro (`AUTH_REQUIRED`, `TIMEOUT`) e mensagem descritiva |
| Persistência e integridade transacional | Database/Storage | API/Backend | SQLite local operando em modo WAL (`Write-Ahead Logging`) garantindo concorrência sem bloqueio de leitura |

</architectural_responsibility_map>

<research_summary>
## Summary

A Phase 1 constrói a espinha dorsal de comunicação e persistência da solução: o backend local em FastAPI rodando em `localhost:5000` apoiado por SQLite3. Este serviço atua como uma fila assíncrona desacoplada entre aplicações consumidoras e a extensão Chrome MV3.

A arquitetura adota FastAPI 0.115+ com Pydantic v2 para validação rigorosa de schemas e documentação OpenAPI interativa automática (`/docs`). O SQLite3 em modo WAL (`Write-Ahead Logging`) oferece suporte nativo e eficiente a leituras e escritas concorrentes em ambiente local sem requerer daemons externos como Redis ou PostgreSQL.

O ponto crítico de design nesta fase é a atomicidade de `GET /proxima-tarefa`. Para evitar que múltiplas requisições da extensão ou múltiplos workers peguem a mesma tarefa simultaneamente, a seleção da tarefa mais antiga (`pendente`) e a atualização imediata para `em_progresso` devem ocorrer dentro de uma única transação atômica (`IMMEDIATE` / `EXCLUSIVE` no SQLite).

**Primary recommendation:** Utilizar `aiosqlite` ou conexão direta SQLite com gerenciamento de contexto assíncrono e `PRAGMA journal_mode=WAL`, garantindo transações atômicas na fila e CORS aberto para origens da extensão (`chrome-extension://*`) e localhost.
</research_summary>

<standard_stack>
## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `fastapi` | 0.115+ | Framework Web REST | Alta performance assíncrona (Starlette/AnyIO), tipagem estrita com Pydantic v2 e documentação Swagger integrada |
| `uvicorn` | 0.32+ | Servidor ASGI | Servidor web assíncrono de alto desempenho para rodar o FastAPI em `127.0.0.1:5000` |
| `pydantic` | 2.9+ | Validação e serialização de dados | Modelos de entrada/saída tipados com serialização JSON rápida |
| `sqlite3` (built-in) / `aiosqlite` | 0.20+ | Banco de dados local | Motor SQL embutido no Python, zero infraestrutura, confiabilidade ACID com suporte a WAL |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `httpx` | 0.27+ | Cliente HTTP assíncrono para testes | Testes de integração via `fastapi.testclient` / `AsyncClient` |
| `pytest` | 8.3+ | Framework de testes unitários | Execução automatizada de testes dos endpoints e regras de negócio |
| `pytest-asyncio` | 0.24+ | Plugin assíncrono para pytest | Testes de rotas assíncronas do FastAPI e fixtures de banco |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| SQLite3 Local | Redis / Celery | Desnecessário para este caso de uso: adiciona dependência de daemons externos; SQLite atende perfeitamente a fila mono-usuário local |
| FastAPI | Flask / Express | Flask não é nativamente assíncrono moderno; Express exigiria mudar a linguagem para JS, enquanto o ecossistema de dados/IA local do usuário é Python |

**Installation:**
```bash
pip install fastapi uvicorn pydantic aiosqlite httpx pytest pytest-asyncio
```
</standard_stack>

<architecture_patterns>
## Architecture Patterns

### System Architecture Diagram

```mermaid
flowchart TD
    Client[Cliente / Script Local] -->|POST /tarefas| API[FastAPI Server :5000]
    Client -->|GET /tarefas/{id}| API
    
    subgraph FastAPI Core
        Router[API Router]
        Service[Queue Service]
        Lifespan[Lifespan Startup/Shutdown]
    end
    
    Router --> Service
    Service -->|Transação Atômica| DB[(SQLite Database .db)]
    
    subgraph Extension Endpoints
        Ext1[GET /proxima-tarefa]
        Ext2[POST /concluir-tarefa]
        Ext3[POST /falha-tarefa]
    end
    
    Extension[Extensão Chrome MV3] -->|Polling / Alarme| Ext1
    Extension -->|Relatório Markdown + Fontes| Ext2
    Extension -->|Reporte de Erros| Ext3
    
    Ext1 --> Service
    Ext2 --> Service
    Ext3 --> Service
```

### Recommended Project Structure
```text
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # Instância FastAPI, middlewares CORS, lifespan e rotas
│   ├── config.py            # Variáveis de configuração (porta, db path, etc.)
│   ├── database.py          # Conexão SQLite, pragmas (WAL) e inicialização DDL
│   ├── models.py            # Schemas Pydantic (Request/Response)
│   └── services.py          # Lógica de negócio da fila de tarefas
├── tests/
│   ├── __init__.py
│   ├── conftest.py          # Fixtures de teste (banco isolado, cliente HTTP)
│   └── test_api.py          # Testes completos cobrindo todo o ciclo de vida
├── requirements.txt         # Dependências do backend
└── run.py                   # Script de conveniência para iniciar o servidor
```

### Pattern 1: Transição Atômica de Tarefas na Fila
**What:** Busca a tarefa mais antiga com status `pendente` e a altera imediatamente para `em_progresso` dentro de uma transação exclusiva.
**When to use:** No endpoint `GET /proxima-tarefa`.
**Example:**
```python
import aiosqlite

async def pop_next_task(db_path: str) -> dict | None:
    async with aiosqlite.connect(db_path) as db:
        await db.execute("BEGIN IMMEDIATE")
        async with db.execute(
            """
            SELECT id, prompt, created_at FROM tarefas 
            WHERE status = 'pendente' 
            ORDER BY created_at ASC LIMIT 1
            """
        ) as cursor:
            row = await cursor.fetchone()
            if not row:
                await db.rollback()
                return None
            task_id, prompt, created_at = row
            
        await db.execute(
            """
            UPDATE tarefas 
            SET status = 'em_progresso', updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?
            """,
            (task_id,)
        )
        await db.commit()
        return {"id": task_id, "prompt": prompt, "created_at": created_at}
```

### Pattern 2: Configuração de CORS para Extensões do Chrome
**What:** Permitir que scripts da extensão e aplicações locais façam requisições sem bloqueio de Cross-Origin.
**When to use:** No `main.py` do FastAPI.
**Example:**
```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permite chamadas de chrome-extension:// e localhost
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### Anti-Patterns to Avoid
- **Leitura e escrita separadas sem lock:** Fazer `SELECT` para achar tarefa e depois outro `UPDATE` em conexão separada gera race condition se duas abas consultarem ao mesmo tempo.
- **Armazenamento de fontes sem formato estruturado:** Salvar fontes como texto corrido em vez de JSON serializado dificulta consumo automatizado por outras ferramentas.
- **Bloqueio do event loop do FastAPI:** Fazer chamadas síncronas pesadas de IO dentro de rotas `async def` sem threadpool ou sem driver assíncrono.
</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Validação de payload HTTP | Validação manual com `if/else` | Pydantic v2 `BaseModel` | Valida tipos, gera mensagens amigáveis de erro 422 e documenta Swagger automaticamente |
| Servidor Web HTTP/ASGI | Scripts socket manuais | Uvicorn | Tratamento robusto de conexões HTTP/1.1, keep-alive e sinais OS (SIGINT/SIGTERM) |
| Gerenciamento de Concorrência SQLite | Locks de arquivo manuais em Python (`.lock`) | SQLite WAL mode (`PRAGMA journal_mode=WAL;`) | O próprio SQLite gerencia leituras concorrentes em nível de banco de dados |
</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### Pitfall 1: Bloqueio "Database is locked" no SQLite
**What goes wrong:** Múltiplas requisições simultâneas falham com `sqlite3.OperationalError: database is locked`.
**Why it happens:** O modo padrão do SQLite (`rollback journal`) bloqueia todo o arquivo de banco durante qualquer escrita.
**How to avoid:**
1. Configurar `PRAGMA journal_mode=WAL;` na inicialização do banco.
2. Definir `PRAGMA busy_timeout = 5000;` (espera até 5 segundos antes de lançar erro).
3. Manter transações o mais curtas possível.

### Pitfall 2: Descasamento de Tipos e Fuso Horário em Timestamps
**What goes wrong:** SQLite armazena datas como strings e ordenação por data falha se formatos variarem.
**Why it happens:** Inconsistência entre `datetime.utcnow()`, ISO-8601 e `CURRENT_TIMESTAMP`.
**How to avoid:** Usar ISO-8601 em UTC (`datetime.now(timezone.utc).isoformat()`) padronizado em todo o código e schemas.

### Pitfall 3: Retorno Inconsistente de "Fila Vazia"
**What goes wrong:** A extensão espera um formato fixo quando não há tarefas pendentes e quebra se receber 404 ou 500.
**Why it happens:** Falta de contrato explícito para fila vazia.
**How to avoid:** Padronizar `GET /proxima-tarefa` para retornar `200 OK` com `{"tarefa": null}` ou `204 No Content` explicitamente documentado. Recomendado: `200 OK` com `{"tarefa": null}` para facilitar parsing uniforme no `fetch` da extensão.
</common_pitfalls>

<code_examples>
## Code Examples

### DDL Inicial do SQLite
```sql
CREATE TABLE IF NOT EXISTS tarefas (
    id TEXT PRIMARY KEY,
    prompt TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pendente', 'em_progresso', 'concluida', 'falha')),
    markdown_relatorio TEXT,
    fontes TEXT,
    erro TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tarefas_status_created ON tarefas(status, created_at);
```

### Modelos Pydantic v2
```python
from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field

class TarefaCreate(BaseModel):
    prompt: str = Field(..., min_length=1, description="Instrução detalhada da pesquisa")

class Fonte(BaseModel):
    titulo: Optional[str] = None
    url: str

class ConcluirTarefaRequest(BaseModel):
    id: str
    markdown_relatorio: str = Field(..., description="Conteúdo convertido para Markdown")
    fontes: Optional[List[Fonte]] = Field(default_factory=list)

class FalhaTarefaRequest(BaseModel):
    id: str
    erro: str = Field(..., description="Mensagem descritiva do erro")
    codigo: Optional[str] = Field(default="UNKNOWN_ERROR", description="Código do erro (ex: AUTH_REQUIRED, TIMEOUT)")

class TarefaResponse(BaseModel):
    id: str
    prompt: str
    status: str
    markdown_relatorio: Optional[str] = None
    fontes: Optional[List[Any]] = None
    erro: Optional[str] = None
    created_at: str
    updated_at: str
```
</code_examples>

<validation_architecture>
## Validation Architecture

A estratégia de validação para a Phase 1 baseia-se em testes automatizados com `pytest` cobrindo 100% dos fluxos de dados e transições de estado dos endpoints da API.

### Test Infrastructure
- **Framework:** `pytest` (8.3+) + `pytest-asyncio` (0.24+) + `httpx` (0.27+)
- **Runner:** `pytest backend/tests/test_api.py -v`
- **Configuração de Isolamento:** Cada sessão de teste utiliza um banco de dados SQLite isolado em memória ou arquivo temporário descartável, garantindo que testes não interfiram na base local de produção.

### Test Scenarios
1. **Ciclo de Vida Feliz:**
   - `POST /tarefas` enfileira prompt -> retorna status `pendente`.
   - `GET /tarefas/{id}` retorna tarefa com status `pendente`.
   - `GET /proxima-tarefa` consome a tarefa -> status altera para `em_progresso`.
   - `GET /proxima-tarefa` subsequente retorna `{"tarefa": null}` (fila vazia).
   - `POST /concluir-tarefa` envia relatório Markdown e fontes -> status altera para `concluida`.
   - `GET /tarefas/{id}` retorna status `concluida` com o relatório completo e lista de fontes.
2. **Ciclo de Falha:**
   - Tarefa em `em_progresso` recebe `POST /falha-tarefa` -> status altera para `falha` com mensagem e código de erro persistidos.
3. **Casos de Borda e Validações:**
   - Requisição de tarefa inexistente retorna `404 Not Found`.
   - Payload inválido (prompt vazio) retorna `422 Unprocessable Entity`.
   - Tentativa de concluir tarefa que não existe retorna `404 Not Found`.
</validation_architecture>

<sota_updates>
## State of the Art (2024-2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| FastAPI `@app.on_event("startup")` | `lifespan` context manager (`@asynccontextmanager`) | FastAPI 0.93+ | Gerenciamento de ciclo de vida moderno e sem avisos de depreciação |
| Pydantic v1 (`.dict()`, `regex=...`) | Pydantic v2 (`.model_dump()`, `pattern=...`) | Pydantic 2.0+ | Serialização 5x a 20x mais rápida e sintaxe limpa |
| SQLAlchemy ORM pesado para fila local | `aiosqlite` / SQL direto otimizado | - | Elimina complexidade e sobrecarga desnecessária para esquema simples de fila |
</sota_updates>

<open_questions>
## Open Questions

1. **Expiração/Timeout de Tarefas em Progresso:**
   - O que sabemos: Se uma pesquisa falhar sem reportar erro (ex: navegador fechado à força), a tarefa pode ficar presa em `em_progresso`.
   - Recomendação: Na Fase 1 focar nos endpoints fundamentais. Na Fase 5 adicionar um mecanismo de reaproveitamento/timeout para tarefas que excedam tempo limite configurável.
</open_questions>

<sources>
## Sources

### Primary (HIGH confidence)
- FastAPI Official Documentation (Lifespan, Dependencies, TestClient)
- SQLite Official Documentation (WAL mode, transactions, concurrency)
- Pydantic v2 Official Guides

### Secondary (MEDIUM confidence)
- Práticas consolidadas de design de filas REST atômicas em microsserviços Python
</sources>

<metadata>
## Metadata

**Research scope:** Backend local FastAPI, SQLite schema, task lifecycle endpoints, CORS and pytest suite.
</metadata>
