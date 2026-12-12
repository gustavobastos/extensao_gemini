import pytest
import httpx


@pytest.mark.asyncio
async def test_dashboard_ui_html_structure(client: httpx.AsyncClient):
    """Valida que o HTML do dashboard servido em GET / possui todos os nós essenciais, scripts CDN e copywriting contratual."""
    response = await client.get("/")
    assert response.status_code == 200
    html = response.text

    # CDNs obrigatórias
    assert "cdn.tailwindcss.com" in html
    assert "marked.min.js" in html

    # Elementos do DOM obrigatórios pelo contrato
    assert 'id="task-list"' in html
    assert 'id="detail-panel"' in html
    assert 'id="delete-modal"' in html
    assert 'id="clear-queue-modal"' in html
    assert 'id="clear-queue-btn"' in html
    assert 'id="report-container"' in html
    assert 'id="sources-container"' in html
    assert 'id="search-input"' in html
    assert 'id="filter-pills"' in html

    # Tokens de copywriting obrigatórios do 06-UI-SPEC.md
    assert "Gemini Web Deep Research" in html
    assert "Copiar Relatório Markdown" in html
    assert "Excluir Tarefa" in html
    assert "Limpar fila (remover todas)" in html
    assert "Nenhuma pesquisa registrada" in html
    assert "A fila de pesquisas está vazia no momento" in html
    assert "Nenhuma pesquisa selecionada" in html
    assert "Selecione uma tarefa na lista lateral para inspecionar os detalhes" in html
    assert "Falha na Execução" in html
    assert "Houve uma interrupção durante a automação no Gemini Web" in html
    assert "Tem certeza que deseja remover esta pesquisa permanentemente da fila?" in html
    assert "Atualização automática ativa (4s)" in html
    assert "Atualização automática pausada" in html


@pytest.mark.asyncio
async def test_dashboard_ui_static_files_accessible(client: httpx.AsyncClient):
    """Valida que a rota /static serve arquivos estáticos adequadamente."""
    response = await client.get("/static/index.html")
    assert response.status_code == 200
    assert "text/html" in response.headers.get("content-type", "")
    assert "marked.min.js" in response.text
