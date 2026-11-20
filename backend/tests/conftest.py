from collections.abc import AsyncGenerator
from pathlib import Path
import pytest
import pytest_asyncio
import httpx

from backend.app import config
from backend.app.database import init_db
from backend.app.main import app


@pytest_asyncio.fixture
async def test_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> str:
    """Configura e inicializa um banco SQLite isolado para testes."""
    db_file = tmp_path / "test_tarefas.db"
    db_path = str(db_file)
    monkeypatch.setattr(config, "DB_PATH", db_path)
    await init_db(db_path)
    return db_path


@pytest_asyncio.fixture
async def client(test_db: str) -> AsyncGenerator[httpx.AsyncClient, None]:
    """Fornece um cliente HTTP assíncrono conectado à aplicação FastAPI de teste."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
