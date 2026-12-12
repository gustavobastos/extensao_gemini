"""Propaga ports.json (fonte única) para a extensão: ports.js e manifest.json.

Uso: python scripts/sync_ports.py   (rode após editar ports.json e recarregue a extensão)
O backend lê ports.json diretamente (env HOST/PORT sobrescrevem).
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
cfg = json.loads((ROOT / "ports.json").read_text(encoding="utf-8"))
port = int(cfg["backend"]["port"])

(ROOT / "extension/background/ports.js").write_text(
    "// GERADO por scripts/sync_ports.py a partir de ports.json — não editar.\n"
    f"export const BACKEND_PORT = {port};\n",
    encoding="utf-8",
)

mpath = ROOT / "extension/manifest.json"
m = json.loads(mpath.read_text(encoding="utf-8"))
m["host_permissions"] = [
    f"http://localhost:{port}/*",
    f"http://127.0.0.1:{port}/*",
    "https://gemini.google.com/*",
]
mpath.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Sincronizado: backend porta {port}")
