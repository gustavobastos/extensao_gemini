# Phase 6: Dashboard Web, Visualização de Execuções e Gerenciamento de Fila - Context

**Gathered:** 2026-11-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Esta fase entrega uma interface gráfica web moderna e responsiva servida diretamente pelo backend FastAPI em `http://localhost:5000/`. A UI permite ao usuário visualizar todas as tarefas da fila em tempo real, filtrar por status (`pendente`, `em_progresso`, `concluida`, `falha`), inspecionar o retorno formatado em Markdown com lista de fontes e metadados, analisar logs de erros em tarefas com falha/timeout, e remover/cancelar tarefas da fila com persistência no banco SQLite através do endpoint `DELETE /tarefas/{id}`.

</domain>

<decisions>
## Implementation Decisions

### Layout do Dashboard
- **D-01:** Layout Master-Detail moderno com split-view responsivo.
  - Painel lateral esquerdo com resumo de métricas (total, pendentes, em progresso, concluídas, falhas), lista de tarefas com badges coloridos de status, preview do prompt, timestamps e botão de remoção rápida.
  - Painel principal direito com visão detalhada da tarefa selecionada (prompt completo, status, duração, fontes citadas e visualizador de relatório).

### Renderização do Retorno & Markdown
- **D-02:** Renderização do relatório final utilizando a biblioteca `marked.js` carregada via CDN no frontend, garantindo formatação tipográfica limpa de cabeçalhos, listas, blocos de código e tabelas.
- **D-03:** Exibição das fontes citadas em chips/cards clicáveis com link direto para navegação externa.
- **D-04:** Botão de ação rápida "Copiar Markdown" para facilitar o reuso do relatório bruto na área de transferência.

### Tratamento e Exibição de Falhas
- **D-05:** Para tarefas com status `falha`, exibir destaque visual de alerta com o código do erro (`codigo_erro`), mensagem explicativa e orientações para diagnóstico/reprocessamento.

### Gerenciamento de Fila e Remoção
- **D-06:** Botão de exclusão de tarefa na UI com confirmação via modal/diálogo visual.
- **D-07:** Endpoint REST `DELETE /tarefas/{id}` implementado no FastAPI com remoção atômica no SQLite via `services.deletar_tarefa`. Caso a tarefa excluída seja a aberta no painel detalhado, o painel é resetado para estado vazio amigável.

### Atualização e Tempo Real
- **D-08:** Polling automático client-side a cada 4 segundos para atualizar status da fila sem travar a interface nem resetar a leitura da tarefa atualmente aberta. Toggle visual de pausar/retomar auto-refresh na barra superior.

### Arquitetura de Entrega Web
- **D-09:** A interface será servida como SPA estática pura (HTML5 + Tailwind CSS via CDN + Vanilla JS) hospedada em `backend/app/static/` e servida nativamente pelo FastAPI via `StaticFiles` e rota raiz `/`. Zero dependências de build tools (Node.js/Webpack) mantendo o ecossistema Python puro.
- **D-10:** Novo endpoint `GET /tarefas` no FastAPI retornando a lista de tarefas com suporte a filtro opcional por status e ordenação por `created_at DESC`.

### the agent's Discretion
O usuário solicitou: *"Faça como achar melhor"*, delegando discricionariedade total para as escolhas de design, paleta de cores, componentes visuais e padrões de usabilidade para garantir a melhor experiência de usuário possível.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requisitos e Projeto
- `.planning/PROJECT.md` — Visão geral e restrições arquiteturais do projeto.
- `.planning/REQUIREMENTS.md` — Requisitos DASH-01 a DASH-03, DETAIL-01 a DETAIL-03 e QUEUE-01 a QUEUE-02.
- `.planning/ROADMAP.md` — Definição e critérios de sucesso da Fase 6.

### Código Backend Existente
- `backend/app/main.py` — Definição dos endpoints REST FastAPI e ciclo de vida.
- `backend/app/services.py` — Camada de persistência e manipulação assíncrona do banco SQLite.
- `backend/app/models.py` — Schemas Pydantic para validação e serialização de tarefas.
- `backend/app/database.py` — Conexão e inicialização do SQLite com `aiosqlite`.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/database.py`: `get_db(db_path)` gerenciador de contexto assíncrono para transações SQLite.
- `backend/app/models.py`: `TarefaResponse` schema completo com campos `id`, `prompt`, `status`, `markdown_relatorio`, `fontes`, `erro`, `created_at`, `updated_at`.

### Established Patterns
- Funções assíncronas em `backend/app/services.py` recebendo `db_path: str`.
- Timestamps ISO-8601 em UTC gerados via `_now_iso_utc()`.
- Middleware CORS configurado em `main.py` permitindo chamadas do navegador.

### Integration Points
- `backend/app/services.py`:
  - Adicionar `listar_tarefas(db_path: str, status: Optional[str] = None) -> List[Dict[str, Any]]`
  - Adicionar `deletar_tarefa(db_path: str, task_id: str) -> bool`
- `backend/app/main.py`:
  - Adicionar rota `GET /tarefas` retornando `List[TarefaResponse]`
  - Adicionar rota `DELETE /tarefas/{id}` retornando status 200/204
  - Montar diretório `backend/app/static` e servir `index.html` na rota `/`
- `backend/tests/`:
  - Adicionar testes automatizados cobrindo `GET /tarefas`, `DELETE /tarefas/{id}` e rota web `/`.

</code_context>

<specifics>
## Specific Ideas

- Layout limpo e moderno com tema escuro elegante (dark mode ou suporte a dark/light neutro) condizente com interfaces de IA/desenvolvimento.
- Cards com indicadores de status: `pendente` (amarelo), `em_progresso` (azul animado pulsante), `concluida` (verde), `falha` (vermelho).
- Filtros rápidos no topo da lista: "Todas", "Pendentes", "Em Progresso", "Concluídas", "Falhas".

</specifics>

<deferred>
## Deferred Ideas

- Sistema de criação de tarefas com envio de novos prompts diretamente pela UI (já suportado via API `POST /tarefas`, pode receber formulário modal no dashboard ou em milestone posterior).
- Exportação em PDF do relatório renderizado.

</deferred>

---

*Phase: 06-Dashboard Web, Visualização de Execuções e Gerenciamento de Fila*
*Context gathered: 2026-11-20*
