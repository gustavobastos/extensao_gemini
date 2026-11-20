from datetime import datetime, timezone
import json
from typing import Any, Dict, Optional
import uuid

from backend.app.database import get_db


def _now_iso_utc() -> str:
    """Retorna timestamp ISO-8601 em UTC."""
    return datetime.now(timezone.utc).isoformat()


async def criar_tarefa(db_path: str, prompt: str) -> Dict[str, Any]:
    """Cria uma nova tarefa na fila com status 'pendente'."""
    task_id = str(uuid.uuid4())
    now = _now_iso_utc()
    status = "pendente"

    async with get_db(db_path) as db:
        await db.execute(
            """
            INSERT INTO tarefas (id, prompt, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (task_id, prompt, status, now, now),
        )
        await db.commit()

    return {
        "id": task_id,
        "prompt": prompt,
        "status": status,
        "markdown_relatorio": None,
        "fontes": None,
        "erro": None,
        "created_at": now,
        "updated_at": now,
    }


async def obter_tarefa_por_id(db_path: str, task_id: str) -> Optional[Dict[str, Any]]:
    """Busca uma tarefa no banco pelo seu ID único."""
    async with get_db(db_path) as db:
        async with db.execute(
            """
            SELECT id, prompt, status, markdown_relatorio, fontes, erro, created_at, updated_at
            FROM tarefas
            WHERE id = ?
            """,
            (task_id,),
        ) as cursor:
            row = await cursor.fetchone()
            if not row:
                return None

            fontes_raw = row["fontes"]
            fontes = None
            if fontes_raw:
                try:
                    fontes = json.loads(fontes_raw)
                except Exception:
                    fontes = []

            return {
                "id": row["id"],
                "prompt": row["prompt"],
                "status": row["status"],
                "markdown_relatorio": row["markdown_relatorio"],
                "fontes": fontes,
                "erro": row["erro"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
            }
