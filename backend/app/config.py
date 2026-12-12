import json
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

DB_PATH = os.getenv("DATABASE_PATH", str(BASE_DIR / "tarefas.db"))

# Fonte única de portas: <raiz>/ports.json (env HOST/PORT sobrescrevem)
try:
    _ports = json.loads((BASE_DIR.parent / "ports.json").read_text(encoding="utf-8"))["backend"]
except (OSError, KeyError, ValueError):
    _ports = {}
HOST = os.getenv("HOST", _ports.get("host", "127.0.0.1"))
PORT = int(os.getenv("PORT", _ports.get("port", 5000)))
