import pytest
import httpx


@pytest.mark.asyncio
async def test_e2e_ciclo_completo_sucesso(client: httpx.AsyncClient):
    """Valida o ciclo ponta a ponta de sucesso: enfileiramento, consumo, entrega de relatório e persistência."""
    # 1. Enfileira nova tarefa
    prompt = "Pesquisa aprofundada sobre computação quântica e criptografia pós-quântica"
    create_res = await client.post("/tarefas", json={"prompt": prompt})
    assert create_res.status_code == 201
    task_data = create_res.json()
    task_id = task_data["id"]
    assert task_data["status"] == "pendente"

    # 2. Extensão Chrome consome a próxima tarefa
    next_res = await client.get("/proxima-tarefa")
    assert next_res.status_code == 200
    next_task = next_res.json()["tarefa"]
    assert next_task is not None
    assert next_task["id"] == task_id
    assert next_task["status"] == "em_progresso"

    # 3. Extensão conclui a pesquisa e envia o relatório Markdown e fontes
    markdown_relatorio = """# Relatório: Computação Quântica 2026

## Resumo Executivo
A computação quântica atingiu marcos significativos na correção de erros lógicos.

### Descobertas Principais
- Algoritmos tolerantes a falhas demonstram vantagem prática em simulação de materiais.
- Padrões NIST de criptografia pós-quântica já estão em implantação global.
"""
    fontes = [
        {"titulo": "NIST Post-Quantum Cryptography", "url": "https://csrc.nist.gov/projects/post-quantum-cryptography"},
        {"titulo": "Nature Physics Quantum Error Correction", "url": "https://nature.com/articles/s41567-026-001"}
    ]

    complete_res = await client.post("/concluir-tarefa", json={
        "id": task_id,
        "markdown_relatorio": markdown_relatorio,
        "fontes": fontes
    })
    assert complete_res.status_code == 200
    assert complete_res.json()["status"] == "sucesso"

    # 4. Consumidor da API consulta o relatório final
    get_res = await client.get(f"/tarefas/{task_id}")
    assert get_res.status_code == 200
    final_data = get_res.json()
    assert final_data["status"] == "concluida"
    assert final_data["markdown_relatorio"] == markdown_relatorio
    assert len(final_data["fontes"]) == 2
    assert final_data["fontes"][0]["titulo"] == "NIST Post-Quantum Cryptography"
    assert final_data["erro"] is None

    # 5. Fila permanece vazia e desobstruída
    queue_res = await client.get("/proxima-tarefa")
    assert queue_res.status_code == 200
    assert queue_res.json()["tarefa"] is None


@pytest.mark.asyncio
async def test_e2e_ciclo_falha_autenticacao_e_liberacao_fila(client: httpx.AsyncClient):
    """Valida o ciclo de deslogamento/auth_required: reporte de erro e liberação para próximas tarefas."""
    # 1. Cria tarefa inicial
    create_1 = await client.post("/tarefas", json={"prompt": "Pesquisa abortada por falta de login"})
    task_id_1 = create_1.json()["id"]

    # 2. Extensão consome tarefa
    consume_1 = await client.get("/proxima-tarefa")
    assert consume_1.json()["tarefa"]["id"] == task_id_1

    # 3. Extensão detecta redirecionamento para accounts.google.com e reporta falha
    fail_res = await client.post("/falha-tarefa", json={
        "id": task_id_1,
        "erro": "Redirecionamento para tela de login do Google detectado",
        "codigo": "AUTH_REQUIRED"
    })
    assert fail_res.status_code == 200
    assert fail_res.json()["status"] == "sucesso"

    # 4. Verifica status de falha com código AUTH_REQUIRED
    get_1 = await client.get(f"/tarefas/{task_id_1}")
    assert get_1.status_code == 200
    t1_data = get_1.json()
    assert t1_data["status"] == "falha"
    assert "[AUTH_REQUIRED]" in t1_data["erro"]

    # 5. Enfileira nova tarefa após reautenticação simulada
    create_2 = await client.post("/tarefas", json={"prompt": "Segunda tarefa após login restabelecido"})
    task_id_2 = create_2.json()["id"]

    # 6. Verifica que a fila está liberada e entrega a nova tarefa
    consume_2 = await client.get("/proxima-tarefa")
    assert consume_2.status_code == 200
    tarefa_2 = consume_2.json()["tarefa"]
    assert tarefa_2 is not None
    assert tarefa_2["id"] == task_id_2
    assert tarefa_2["status"] == "em_progresso"


@pytest.mark.asyncio
async def test_e2e_ciclo_timeout_e_resiliencia_fila(client: httpx.AsyncClient):
    """Valida o ciclo de estouro de watchdog/timeout no processamento da pesquisa."""
    # 1. Enfileira tarefa que sofrerá timeout
    create_res = await client.post("/tarefas", json={"prompt": "Pesquisa que travará no DOM"})
    task_id = create_res.json()["id"]

    # 2. Consome tarefa
    pop_res = await client.get("/proxima-tarefa")
    assert pop_res.json()["tarefa"]["id"] == task_id

    # 3. Service Worker Watchdog reporta TASK_TIMEOUT ou RESEARCH_TIMEOUT
    fail_res = await client.post("/falha-tarefa", json={
        "id": task_id,
        "erro": "Tempo limite de 35 minutos excedido na geração do relatório",
        "codigo": "TASK_TIMEOUT"
    })
    assert fail_res.status_code == 200

    # 4. Valida persistência da falha
    get_res = await client.get(f"/tarefas/{task_id}")
    assert get_res.status_code == 200
    task_info = get_res.json()
    assert task_info["status"] == "falha"
    assert "[TASK_TIMEOUT]" in task_info["erro"]

    # 5. Fila permanece consistente (nenhuma tarefa pendente)
    next_res = await client.get("/proxima-tarefa")
    assert next_res.json()["tarefa"] is None
