import pytest
import httpx


@pytest.mark.asyncio
async def test_health_check(client: httpx.AsyncClient):
    """Valida o endpoint /health."""
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_criar_tarefa_sucesso(client: httpx.AsyncClient):
    """Valida a criação de tarefa com prompt válido."""
    payload = {"prompt": "Pesquisa sobre fusão nuclear"}
    response = await client.post("/tarefas", json=payload)
    assert response.status_code == 201

    data = response.json()
    assert "id" in data
    assert len(data["id"]) > 0
    assert data["prompt"] == payload["prompt"]
    assert data["status"] == "pendente"
    assert data["markdown_relatorio"] is None
    assert data["fontes"] is None
    assert data["erro"] is None
    assert "created_at" in data
    assert "updated_at" in data


@pytest.mark.asyncio
async def test_criar_tarefa_prompt_vazio(client: httpx.AsyncClient):
    """Valida rejeição de criação com prompt vazio (erro 422)."""
    payload = {"prompt": ""}
    response = await client.post("/tarefas", json=payload)
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_obter_tarefa_sucesso(client: httpx.AsyncClient):
    """Valida a consulta de uma tarefa existente pelo ID."""
    # Cria tarefa
    create_resp = await client.post("/tarefas", json={"prompt": "Exploração espacial em Marte"})
    assert create_resp.status_code == 201
    task_id = create_resp.json()["id"]

    # Consulta tarefa
    get_resp = await client.get(f"/tarefas/{task_id}")
    assert get_resp.status_code == 200
    data = get_resp.json()
    assert data["id"] == task_id
    assert data["prompt"] == "Exploração espacial em Marte"
    assert data["status"] == "pendente"


@pytest.mark.asyncio
async def test_obter_tarefa_inexistente(client: httpx.AsyncClient):
    """Valida que consultar ID inexistente retorna 404."""
    response = await client.get("/tarefas/id-inexistente-123")
    assert response.status_code == 404
    assert response.json()["detail"] == "Tarefa não encontrada"
