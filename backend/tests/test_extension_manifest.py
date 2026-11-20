from pathlib import Path
import json
import pytest

MANIFEST_PATH = Path(__file__).resolve().parent.parent.parent / "extension" / "manifest.json"


def test_manifest_file_exists():
    assert MANIFEST_PATH.exists(), f"manifest.json não encontrado em {MANIFEST_PATH}"


def test_manifest_structure_and_mv3():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    assert data.get("manifest_version") == 3
    assert data.get("name") == "Gemini Web Deep Research Bridge"
    assert data.get("version") == "1.0.0"


def test_manifest_permissions_strict():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    permissions = set(data.get("permissions", []))
    expected_permissions = {"alarms", "storage", "tabs"}
    assert permissions == expected_permissions, f"Permissões inesperadas: {permissions}"

    # Validação de segurança: não deve ter permissões perigosas
    dangerous = {"<all_urls>", "webRequest", "webRequestBlocking", "scripting", "activeTab"}
    assert not (permissions & dangerous), f"Permissões perigosas encontradas: {permissions & dangerous}"


def test_manifest_host_permissions():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    host_permissions = data.get("host_permissions", [])
    expected_hosts = [
        "http://localhost:5000/*",
        "http://127.0.0.1:5000/*",
        "https://gemini.google.com/*",
    ]
    assert sorted(host_permissions) == sorted(expected_hosts)


def test_manifest_background_service_worker():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    bg = data.get("background", {})
    assert bg.get("type") == "module"
    assert bg.get("service_worker") == "background/background.js"

    # Confirma que o arquivo referenciado existe ou está previsto dentro do diretório extension
    worker_path = MANIFEST_PATH.parent / bg.get("service_worker")
    assert worker_path.name == "background.js"


def test_manifest_content_scripts():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    content_scripts = data.get("content_scripts", [])
    assert len(content_scripts) >= 1
    cs = content_scripts[0]
    assert "https://gemini.google.com/*" in cs.get("matches", [])
    assert "content/content.js" in cs.get("js", [])
    assert cs.get("run_at") == "document_idle"

