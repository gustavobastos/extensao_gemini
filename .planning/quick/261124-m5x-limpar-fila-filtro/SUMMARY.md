---
quick_id: "261124-m5x"
slug: "limpar-fila-filtro"
description: "Adicionar botão Limpar fila (remover todas) baseado no filtro ativo na interface gráfica"
created: "2026-11-24T18:36:00.000Z"
completed: "2026-11-24T18:39:00.000Z"
status: complete
---

# Quick Task Summary: Botão Limpar Fila Baseado no Filtro Ativo

## O que foi feito
1. **Backend & Persistência Local**:
   - Adicionada a função `limpar_tarefas(db_path, status)` em [backend/app/services.py](file:///home/gustavo/projetos/extensao_gemini/backend/app/services.py), permitindo excluir atomicamente do SQLite todas as tarefas ou filtrar por status (`pendente`, `em_progresso`, `concluida`, `falha`).
   - Criado o endpoint REST `DELETE /tarefas` em [backend/app/main.py](file:///home/gustavo/projetos/extensao_gemini/backend/app/main.py) com suporte ao query param opcional `status`.
2. **Interface Gráfica Web ([backend/app/static/index.html](file:///home/gustavo/projetos/extensao_gemini/backend/app/static/index.html))**:
   - Adicionado o botão `Limpar fila (remover todas)` (id `#clear-queue-btn`) posicionado diretamente abaixo das pílulas de filtro na barra lateral.
   - Adicionado modal de confirmação acessível (id `#clear-queue-modal`) com mensagens contextuais para prevenir exclusão acidental.
   - Implementada a atualização reativa do rótulo do botão e texto do modal de confirmação conforme o filtro ativo selecionado pelo usuário (`todas`, `pendentes`, `em progresso`, `concluídas`, `falhas`).
   - Integrada chamada `DELETE /tarefas` ou `DELETE /tarefas?status={filtro}` com reset da visualização de detalhes se a tarefa ativa for removida, atualização instantânea da contagem de métricas e feedback visual via toast.
3. **Testes Automatizados**:
   - Adicionados testes de integração em [backend/tests/test_dashboard_api.py](file:///home/gustavo/projetos/extensao_gemini/backend/tests/test_dashboard_api.py) validando limpeza filtrada por status e limpeza total.
   - Adicionados testes estruturais em [backend/tests/test_dashboard_ui.py](file:///home/gustavo/projetos/extensao_gemini/backend/tests/test_dashboard_ui.py) garantindo que o botão, o modal e o copywriting permaneçam consistentes.
   - Suíte de 26 testes pytest e 95 testes Node.js aprovados com 100% de sucesso.
