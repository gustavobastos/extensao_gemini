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


@pytest.mark.asyncio
async def test_proxima_tarefa_fila_vazia(client: httpx.AsyncClient):
    """Valida que /proxima-tarefa retorna 200 com tarefa: null quando fila vazia."""
    response = await client.get("/proxima-tarefa")
    assert response.status_code == 200
    assert response.json() == {"tarefa": None}


@pytest.mark.asyncio
async def test_proxima_tarefa_transicao_atomica(client: httpx.AsyncClient):
    """Valida a transição atômica de status para 'em_progresso' e ordem FIFO."""
    # Cria duas tarefas
    resp_a = await client.post("/tarefas", json={"prompt": "Tarefa A - Primeira"})
    assert resp_a.status_code == 201
    id_a = resp_a.json()["id"]

    resp_b = await client.post("/tarefas", json={"prompt": "Tarefa B - Segunda"})
    assert resp_b.status_code == 201
    id_b = resp_b.json()["id"]

    # Primeiro consumo: deve retornar Tarefa A em_progresso
    pop_1 = await client.get("/proxima-tarefa")
    assert pop_1.status_code == 200
    tarefa_1 = pop_1.json()["tarefa"]
    assert tarefa_1 is not None
    assert tarefa_1["id"] == id_a
    assert tarefa_1["status"] == "em_progresso"

    # Confirma status no banco para Tarefa A
    get_a = await client.get(f"/tarefas/{id_a}")
    assert get_a.status_code == 200
    assert get_a.json()["status"] == "em_progresso"

    # Segundo consumo: deve retornar Tarefa B em_progresso (FIFO)
    pop_2 = await client.get("/proxima-tarefa")
    assert pop_2.status_code == 200
    tarefa_2 = pop_2.json()["tarefa"]
    assert tarefa_2 is not None
    assert tarefa_2["id"] == id_b
    assert tarefa_2["status"] == "em_progresso"

    # Terceiro consumo: fila deve estar vazia
    pop_3 = await client.get("/proxima-tarefa")
    assert pop_3.status_code == 200
    assert pop_3.json()["tarefa"] is None


@pytest.mark.asyncio
async def test_concluir_tarefa_sucesso(client: httpx.AsyncClient):
    """Valida a conclusão de uma tarefa com persistência de relatório e fontes."""
    # Cria e consome tarefa
    create_resp = await client.post("/tarefas", json={"prompt": "Pesquisa sobre Computação Quântica"})
    task_id = create_resp.json()["id"]

    pop_resp = await client.get("/proxima-tarefa")
    assert pop_resp.json()["tarefa"]["id"] == task_id

    # Conclui tarefa
    concluir_payload = {
        "id": task_id,
        "markdown_relatorio": "# Relatório Final: Computação Quântica\n\nResultados avançados...",
        "fontes": [
            {"titulo": "Nature Quantum", "url": "https://nature.com/articles/quantum-123"},
            {"titulo": "IBM Quantum Documentation", "url": "https://quantum.ibm.com/docs"}
        ],
    }
    concluir_resp = await client.post("/concluir-tarefa", json=concluir_payload)
    assert concluir_resp.status_code == 200
    assert concluir_resp.json()["status"] == "sucesso"

    # Verifica persistência da conclusão
    get_resp = await client.get(f"/tarefas/{task_id}")
    assert get_resp.status_code == 200
    data = get_resp.json()
    assert data["status"] == "concluida"
    assert data["markdown_relatorio"] == concluir_payload["markdown_relatorio"]
    assert len(data["fontes"]) == 2
    assert data["fontes"][0]["titulo"] == "Nature Quantum"
    assert data["fontes"][1]["url"] == "https://quantum.ibm.com/docs"
    assert data["erro"] is None

    # Segunda tentativa de concluir a mesma tarefa não deve sobrescrever nem ter sucesso
    dup_resp = await client.post("/concluir-tarefa", json={
        "id": task_id,
        "markdown_relatorio": "Relatório sobrescrito",
        "fontes": [],
    })
    assert dup_resp.status_code == 404

    get_after_dup = await client.get(f"/tarefas/{task_id}")
    assert get_after_dup.json()["markdown_relatorio"] == concluir_payload["markdown_relatorio"]


@pytest.mark.asyncio
async def test_concluir_tarefa_inexistente(client: httpx.AsyncClient):
    """Valida erro 404 ao tentar concluir tarefa que não existe."""
    payload = {
        "id": "id-inexistente-999",
        "markdown_relatorio": "Relatório fantasma",
        "fontes": [],
    }
    response = await client.post("/concluir-tarefa", json=payload)
    assert response.status_code == 404
    assert response.json()["detail"] == "Tarefa não encontrada"


@pytest.mark.asyncio
async def test_falha_tarefa_sucesso(client: httpx.AsyncClient):
    """Valida o registro de falha de uma tarefa com código de erro."""
    # Cria e consome tarefa
    create_resp = await client.post("/tarefas", json={"prompt": "Pesquisa sujeita a erro"})
    task_id = create_resp.json()["id"]
    await client.get("/proxima-tarefa")

    # Registra falha
    falha_payload = {
        "id": task_id,
        "erro": "Sessão expirada ou login necessário no Gemini Web",
        "codigo": "AUTH_REQUIRED",
    }
    falha_resp = await client.post("/falha-tarefa", json=falha_payload)
    assert falha_resp.status_code == 200
    assert falha_resp.json()["status"] == "sucesso"

    # Verifica status e mensagem de erro
    get_resp = await client.get(f"/tarefas/{task_id}")
    assert get_resp.status_code == 200
    data = get_resp.json()
    assert data["status"] == "falha"
    assert "[AUTH_REQUIRED] Sessão expirada" in data["erro"]


@pytest.mark.asyncio
async def test_falha_tarefa_inexistente(client: httpx.AsyncClient):
    """Valida erro 404 ao tentar registrar falha para tarefa inexistente."""
    payload = {
        "id": "id-inexistente-888",
        "erro": "Erro genérico",
        "codigo": "GENERIC_ERROR",
    }
    response = await client.post("/falha-tarefa", json=payload)
    assert response.status_code == 404
    assert response.json()["detail"] == "Tarefa não encontrada"


@pytest.mark.asyncio
async def test_falha_tarefa_limite_atingido_familia_500(client: httpx.AsyncClient):
    """Valida o registro de falha com código da família 500 para limite atingido."""
    create_resp = await client.post("/tarefas", json={"prompt": "Pesquisa sujeita a limite"})
    task_id = create_resp.json()["id"]
    await client.get("/proxima-tarefa")

    falha_payload = {
        "id": task_id,
        "erro": "Limite atingido na página de busca do Gemini",
        "codigo": "503_LIMIT_REACHED",
    }
    falha_resp = await client.post("/falha-tarefa", json=falha_payload)
    assert falha_resp.status_code == 200
    assert falha_resp.json()["status"] == "sucesso"

    get_resp = await client.get(f"/tarefas/{task_id}")
    assert get_resp.status_code == 200
    data = get_resp.json()
    assert data["status"] == "falha"
    assert "[503_LIMIT_REACHED] Limite atingido" in data["erro"]


@pytest.mark.asyncio
async def test_criar_tarefa_deduplica_prompt_ativo(client: httpx.AsyncClient):
    """POST /tarefas com prompt já pendente ou em_progresso retorna a mesma tarefa sem duplicar."""
    prompt = "Pesquisa deduplicada sobre semicondutores"
    resp1 = await client.post("/tarefas", json={"prompt": prompt})
    assert resp1.status_code == 201
    id1 = resp1.json()["id"]

    # Enquanto pendente, reenvio retorna o mesmo ID
    resp2 = await client.post("/tarefas", json={"prompt": prompt})
    assert resp2.json()["id"] == id1

    # Consome para em_progresso; reenvio ainda retorna o mesmo ID
    prox = await client.get("/proxima-tarefa")
    assert prox.json()["tarefa"]["id"] == id1

    resp3 = await client.post("/tarefas", json={"prompt": prompt})
    assert resp3.json()["id"] == id1

    # Após concluir, permite criar uma nova tarefa com o mesmo prompt
    await client.post(
        "/concluir-tarefa",
        json={"id": id1, "markdown_relatorio": "# Relatório", "fontes": []},
    )
    resp4 = await client.post("/tarefas", json={"prompt": prompt})
    assert resp4.json()["id"] != id1
