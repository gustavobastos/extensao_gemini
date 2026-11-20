from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
import aiosqlite

DDL_TAREFAS = """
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
"""


async def configure_connection(db: aiosqlite.Connection) -> None:
    """Aplica PRAGMAs essenciais para WAL mode e concorrência no SQLite."""
    await db.execute("PRAGMA journal_mode=WAL;")
    await db.execute("PRAGMA busy_timeout=5000;")
    await db.execute("PRAGMA synchronous=NORMAL;")


@asynccontextmanager
async def get_db(db_path: str) -> AsyncGenerator[aiosqlite.Connection, None]:
    """Gerenciador de contexto assíncrono para conexão com SQLite."""
    async with aiosqlite.connect(db_path) as db:
        db.row_factory = aiosqlite.Row
        await configure_connection(db)
        yield db


async def init_db(db_path: str) -> None:
    """Inicializa as tabelas e índices no banco de dados SQLite."""
    async with get_db(db_path) as db:
        await db.executescript(DDL_TAREFAS)
        await db.commit()
