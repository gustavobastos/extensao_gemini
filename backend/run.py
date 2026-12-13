import os
import sys
from pathlib import Path

# Garante que a raiz do projeto esteja no sys.path ao executar 'python backend/run.py'
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import uvicorn
from backend.app import config

if __name__ == "__main__":
    reload_enabled = os.getenv("RELOAD", "true").lower() in ("1", "true", "yes")
    uvicorn.run(
        "backend.app.main:app",
        host=config.HOST,
        port=config.PORT,
        reload=reload_enabled,
    )
