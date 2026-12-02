from datetime import datetime, timezone
import json
from typing import Any, Dict, List, Optional
import uuid

import aiosqlite

from backend.app.database import configure_connection, get_db


def _now_iso_utc() -> str:
    """Retorna timestamp ISO-8601 em UTC."""
    return datetime.now(timezone.utc).isoformat()


async def criar_tarefa(db_path: str, prompt: str) -> Dict[str, Any]:
    """Cria uma nova tarefa na fila com status 'pendente', evitando duplicar tarefas ativas com o mesmo prompt."""
    task_id = str(uuid.uuid4())
    now = _now_iso_utc()
    status = "pendente"

    async with get_db(db_path) as db:
        await db.execute("BEGIN IMMEDIATE;")
        async with db.execute(
            """
            SELECT id, prompt, status, markdown_relatorio, fontes, erro, created_at, updated_at
            FROM tarefas
            WHERE prompt = ? AND status IN ('pendente', 'em_progresso')
            ORDER BY created_at ASC
            LIMIT 1
            """,
            (prompt,),
        ) as cursor:
            existing = await cursor.fetchone()
            if existing:
                await db.rollback()
                fontes_raw = existing["fontes"]
                fontes = None
                if fontes_raw:
                    try:
                        fontes = json.loads(fontes_raw)
                    except Exception:
                        fontes = []
                return {
                    "id": existing["id"],
                    "prompt": existing["prompt"],
                    "status": existing["status"],
                    "markdown_relatorio": existing["markdown_relatorio"],
                    "fontes": fontes,
                    "erro": existing["erro"],
                    "created_at": existing["created_at"],
                    "updated_at": existing["updated_at"],
                }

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


async def obter_proxima_tarefa(db_path: str) -> Optional[Dict[str, Any]]:
    """Busca a tarefa pendente mais antiga e atualiza seu status para 'em_progresso' atomicamente."""
    now = _now_iso_utc()
    async with aiosqlite.connect(db_path) as db:
        db.row_factory = aiosqlite.Row
        await configure_connection(db)
        await db.execute("BEGIN IMMEDIATE;")

        async with db.execute(
            """
            SELECT id, prompt, status, markdown_relatorio, fontes, erro, created_at, updated_at
            FROM tarefas
            WHERE status = 'pendente'
            ORDER BY created_at ASC
            LIMIT 1
            """
        ) as cursor:
            row = await cursor.fetchone()
            if not row:
                await db.rollback()
                return None

            task_id = row["id"]
            prompt = row["prompt"]
            created_at = row["created_at"]

        await db.execute(
            """
            UPDATE tarefas
            SET status = 'em_progresso', updated_at = ?
            WHERE id = ?
            """,
            (now, task_id),
        )
        await db.commit()

        return {
            "id": task_id,
            "prompt": prompt,
            "status": "em_progresso",
            "markdown_relatorio": None,
            "fontes": None,
            "erro": None,
            "created_at": created_at,
            "updated_at": now,
        }


async def concluir_tarefa(
    db_path: str,
    task_id: str,
    markdown_relatorio: str,
    fontes: Optional[List[Dict[str, Any]]] = None,
) -> bool:
    """Atualiza a tarefa para 'concluida' salvando relatório e fontes."""
    now = _now_iso_utc()
    fontes_json = json.dumps(fontes or [])

    async with get_db(db_path) as db:
        cursor = await db.execute(
            """
            UPDATE tarefas
            SET status = 'concluida', markdown_relatorio = ?, fontes = ?, erro = NULL, updated_at = ?
            WHERE id = ? AND status != 'concluida'
            """,
            (markdown_relatorio, fontes_json, now, task_id),
        )
        await db.commit()
        return cursor.rowcount > 0


async def falhar_tarefa(
    db_path: str,
    task_id: str,
    erro_msg: str,
    codigo_erro: str = "UNKNOWN_ERROR",
) -> bool:
    """Atualiza a tarefa para 'falha' registrando o erro, desde que não tenha sido concluída."""
    now = _now_iso_utc()
    erro_formatado = f"[{codigo_erro}] {erro_msg}" if codigo_erro else erro_msg

    async with get_db(db_path) as db:
        cursor = await db.execute(
            """
            UPDATE tarefas
            SET status = 'falha', erro = ?, updated_at = ?
            WHERE id = ? AND status != 'concluida'
            """,
            (erro_formatado, now, task_id),
        )
        await db.commit()
        return cursor.rowcount > 0


async def listar_tarefas(db_path: str, status: Optional[str] = None) -> List[Dict[str, Any]]:
    """Retorna lista de tarefas ordenadas por created_at DESC com suporte a filtro opcional por status."""
    async with get_db(db_path) as db:
        if status:
            query = """
                SELECT id, prompt, status, markdown_relatorio, fontes, erro, created_at, updated_at
                FROM tarefas
                WHERE status = ?
                ORDER BY created_at DESC
            """
            params = (status,)
        else:
            query = """
                SELECT id, prompt, status, markdown_relatorio, fontes, erro, created_at, updated_at
                FROM tarefas
                ORDER BY created_at DESC
            """
            params = ()

        async with db.execute(query, params) as cursor:
            rows = await cursor.fetchall()
            tarefas = []
            for row in rows:
                fontes_raw = row["fontes"]
                fontes = None
                if fontes_raw:
                    try:
                        fontes = json.loads(fontes_raw)
                    except Exception:
                        fontes = []

                tarefas.append(
                    {
                        "id": row["id"],
                        "prompt": row["prompt"],
                        "status": row["status"],
                        "markdown_relatorio": row["markdown_relatorio"],
                        "fontes": fontes,
                        "erro": row["erro"],
                        "created_at": row["created_at"],
                        "updated_at": row["updated_at"],
                    }
                )
            return tarefas


async def deletar_tarefa(db_path: str, task_id: str) -> bool:
    """Exclui uma tarefa do banco SQLite atomicamente pelo seu ID único."""
    async with get_db(db_path) as db:
        cursor = await db.execute(
            "DELETE FROM tarefas WHERE id = ?",
            (task_id,),
        )
        await db.commit()
        return cursor.rowcount > 0


async def limpar_tarefas(db_path: str, status: Optional[str] = None) -> int:
    """Exclui tarefas do banco SQLite atomicamente, opcionalmente filtrando por status."""
    async with get_db(db_path) as db:
        if status and status != "todas":
            cursor = await db.execute(
                "DELETE FROM tarefas WHERE status = ?",
                (status,),
            )
        else:
            cursor = await db.execute("DELETE FROM tarefas")
        await db.commit()
        return cursor.rowcount


