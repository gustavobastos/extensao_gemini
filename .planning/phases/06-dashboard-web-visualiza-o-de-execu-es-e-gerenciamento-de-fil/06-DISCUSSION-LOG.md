# Phase 6: Dashboard Web, Visualização de Execuções e Gerenciamento de Fila - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-11-20
**Phase:** 06-Dashboard Web, Visualização de Execuções e Gerenciamento de Fila
**Areas discussed:** Layout do Dashboard, Renderização do Retorno, Regras de Remoção da Fila, Frequência e Controle de Atualização

---

## Áreas Apresentadas e Decisão do Usuário

| Opção Apresentada | Descrição | Selecionado |
|---|---|---|
| Layout do Dashboard | Split view (lista à esquerda + detalhes à direita) vs Tabela com Modal | Builder's choice |
| Renderização do Retorno | Exibição de relatório Markdown com destaque e botões de cópia rápida | Builder's choice |
| Regras de Remoção da Fila | Exclusão física definitiva vs Cancelamento de tarefas em andamento | Builder's choice |
| Frequência de Atualização | Polling automático a cada 3-5s com botão de pausa/retomada manual | Builder's choice |

**User's choice:** *"Faça como achar melhor"*
**Notes:** O usuário conferiu total autonomia ao builder para adotar a arquitetura mais limpa, robusta e direta.

---

## the agent's Discretion

Como o usuário instruiu "Faça como achar melhor", foram adotadas as seguintes decisões padrão de engenharia e UX:
1. **Master-Detail Split View**: Melhor ergonomia para leitura simultânea de tarefas e navegação rápida por relatórios sem abrir/fechar modais repetidamente.
2. **`marked.js` via CDN**: Renderizador leve e seguro para visualização de Markdown rico no navegador com suporte a tabelas e blocos de código.
3. **Endpoint REST `DELETE /tarefas/{id}`**: Exclusão atômica no SQLite com confirmação prévia no client para prevenir deleções acidentais.
4. **Auto-refresh a cada 4s**: Polling inteligente que preserva a tarefa em leitura sem causar flickering na tela.
5. **Arquitetura Zero-Build**: Servido nativamente via `StaticFiles` do FastAPI sem a necessidade de build steps adicionais em Node.js.

## Deferred Ideas

- Criação de novas tarefas diretamente pelo dashboard (pode ser incorporado na UI ou mantido via REST API).
- Exportação dos relatórios em PDF.
