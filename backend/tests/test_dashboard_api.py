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


@pytest.mark.asyncio
async def test_limpar_tarefas_com_filtro_e_todas(client: httpx.AsyncClient):
    """Valida a exclusão em lote de tarefas sem filtro (todas) e com filtro por status."""
    # Cria tarefas com diferentes status
    c1 = await client.post("/tarefas", json={"prompt": "Pendente 1"})
    id1 = c1.json()["id"]

    c2 = await client.post("/tarefas", json={"prompt": "Pendente 2"})
    id2 = c2.json()["id"]

    c3 = await client.post("/tarefas", json={"prompt": "Concluida 1"})
    id3 = c3.json()["id"]
    await client.post(
        "/concluir-tarefa",
        json={"id": id3, "markdown_relatorio": "# Concluída", "fontes": []},
    )

    c4 = await client.post("/tarefas", json={"prompt": "Falha 1"})
    id4 = c4.json()["id"]
    await client.post(
        "/falha-tarefa",
        json={"id": id4, "erro": "Erro simulado", "codigo": "ERR_TEST"},
    )

    # Verifica que existem 4 tarefas
    resp_all = await client.get("/tarefas")
    assert len(resp_all.json()) == 4

    # 1. Limpa apenas concluídas via DELETE /tarefas?status=concluida
    del_concluidas = await client.delete("/tarefas?status=concluida")
    assert del_concluidas.status_code == 200
    assert del_concluidas.json()["removidos"] == 1

    # Verifica que restam 3 tarefas (as pendentes e a falha)
    resp_rest = await client.get("/tarefas")
    ids_restantes = [t["id"] for t in resp_rest.json()]
    assert id3 not in ids_restantes
    assert id1 in ids_restantes
    assert id2 in ids_restantes
    assert id4 in ids_restantes

    # 2. Limpa pendentes via DELETE /tarefas?status=pendente
    del_pendentes = await client.delete("/tarefas?status=pendente")
    assert del_pendentes.status_code == 200
    assert del_pendentes.json()["removidos"] == 2

    # Verifica que resta apenas a falha
    resp_falha = await client.get("/tarefas")
    assert len(resp_falha.json()) == 1
    assert resp_falha.json()[0]["id"] == id4

    # 3. Limpa todas restantes sem filtro via DELETE /tarefas
    del_all = await client.delete("/tarefas")
    assert del_all.status_code == 200
    assert del_all.json()["removidos"] == 1

    # Fila completamente vazia
    resp_empty = await client.get("/tarefas")
    assert resp_empty.json() == []

