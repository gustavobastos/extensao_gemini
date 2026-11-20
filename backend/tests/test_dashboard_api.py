import pytest
import httpx


@pytest.mark.asyncio
async def test_dashboard_raiz(client: httpx.AsyncClient):
    """Valida que GET / retorna 200 OK com media_type text/html e conteúdo básico."""
    response = await client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers.get("content-type", "")
    assert "Gemini Web Deep Research - Dashboard" in response.text


@pytest.mark.asyncio
async def test_listar_tarefas(client: httpx.AsyncClient):
    """Valida listagem de tarefas com ordenação DESC e filtro por status."""
    # Lista inicial vazia
    resp_init = await client.get("/tarefas")
    assert resp_init.status_code == 200
    assert resp_init.json() == []

    # Cria tarefas
    c1 = await client.post("/tarefas", json={"prompt": "Tarefa 1"})
    id1 = c1.json()["id"]

    c2 = await client.post("/tarefas", json={"prompt": "Tarefa 2"})
    id2 = c2.json()["id"]

    # Altera status da primeira para concluida
    await client.post(
        "/concluir-tarefa",
        json={
            "id": id1,
            "markdown_relatorio": "# Relatório 1",
            "fontes": [{"titulo": "Fonte A", "url": "https://example.com/a"}],
        },
    )

    # Listar todas: deve retornar id2 (mais recente) e id1
    resp_all = await client.get("/tarefas")
    assert resp_all.status_code == 200
    tarefas = resp_all.json()
    assert len(tarefas) == 2
    assert tarefas[0]["id"] == id2
    assert tarefas[0]["status"] == "pendente"
    assert tarefas[1]["id"] == id1
    assert tarefas[1]["status"] == "concluida"
    assert len(tarefas[1]["fontes"]) == 1
    assert tarefas[1]["fontes"][0]["titulo"] == "Fonte A"

    # Filtrar por status concluida
    resp_concluidas = await client.get("/tarefas?status=concluida")
    assert resp_concluidas.status_code == 200
    concluidas = resp_concluidas.json()
    assert len(concluidas) == 1
    assert concluidas[0]["id"] == id1

    # Filtrar por status pendente
    resp_pendentes = await client.get("/tarefas?status=pendente")
    assert resp_pendentes.status_code == 200
    pendentes = resp_pendentes.json()
    assert len(pendentes) == 1
    assert pendentes[0]["id"] == id2


@pytest.mark.asyncio
async def test_deletar_tarefa(client: httpx.AsyncClient):
    """Valida a exclusão de tarefa por ID e tratamento de 404."""
    # Cria tarefa
    c = await client.post("/tarefas", json={"prompt": "Tarefa a deletar"})
    task_id = c.json()["id"]

    # Deleta com sucesso
    del_resp = await client.delete(f"/tarefas/{task_id}")
    assert del_resp.status_code == 200
    del_data = del_resp.json()
    assert del_data["status"] == "sucesso"
    assert del_data["id"] == task_id

    # Segunda tentativa de delete: deve retornar 404
    del_again = await client.delete(f"/tarefas/{task_id}")
    assert del_again.status_code == 404
    assert del_again.json()["detail"] == "Tarefa não encontrada"

    # Consulta subsequente: deve retornar 404
    get_resp = await client.get(f"/tarefas/{task_id}")
    assert get_resp.status_code == 404
