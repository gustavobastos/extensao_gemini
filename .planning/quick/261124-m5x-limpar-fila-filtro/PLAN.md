---
quick_id: "261124-m5x"
slug: "limpar-fila-filtro"
description: "Adicionar botão Limpar fila (remover todas) baseado no filtro ativo na interface gráfica"
created: "2026-11-24T18:36:00.000Z"
status: "complete"
---

# Quick Plan: Botão Limpar Fila Baseado no Filtro Ativo

## Contexto
O usuário solicitou:
"Na interface gráfica, adicione o botão Limpar fila (remover todas). A ação deve se basear no filtro marcado"

Atualmente a interface web permite excluir tarefas individualmente pelo botão "Excluir Tarefa" no card ou no painel de detalhes (`DELETE /tarefas/{id}`). Não há suporte para limpeza em lote da fila baseado no status/filtro selecionado (Todas, Pendentes, Em Progresso, Concluídas, Falhas).

## Objetivos
1. **Backend**:
   - Criar serviço `limpar_tarefas(db_path, status)` em `backend/app/services.py` para exclusão atômica de tarefas (todas ou filtradas por status).
   - Criar endpoint `DELETE /tarefas` em `backend/app/main.py` aceitando query param opcional `status`.
2. **Interface Gráfica (`backend/app/static/index.html`)**:
   - Adicionar o botão com rótulo "Limpar fila (remover todas)" na barra de filtros da lista lateral.
   - Adicionar modal de confirmação de exclusão em lote para evitar cliques acidentais.
   - Integrar lógica JS para enviar a deleção filtrada baseada em `currentFilter` (`todas`, `pendente`, `em_progresso`, `concluida`, `falha`).
   - Atualizar a lista de tarefas, resetar visualização de detalhes se a tarefa selecionada tiver sido removida, e exibir notificação toast com o total removido.
3. **Testes Automatizados**:
   - Validar endpoint `DELETE /tarefas` no `backend/tests/test_dashboard_api.py`.
   - Validar presença do botão e modal de confirmação no `backend/tests/test_dashboard_ui.py`.
