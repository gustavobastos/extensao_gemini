# Roadmap: Gemini Web Deep Research Bridge

## Overview

Este roadmap estrutura a construção de uma ponte 100% autônoma entre uma fila local em Python FastAPI e a interface web do Google Gemini (Deep Research) usando uma Extensão Chrome Manifest V3, além de uma interface gráfica web integrada para monitoramento e gestão de tarefas.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3...): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

### Milestone v1.0 (Completed)
- [x] **Phase 1: Backend Local & Fila de Tarefas (FastAPI + SQLite)** - Servidor REST com banco SQLite, gerenciamento de status de tarefas e endpoints de integração. (completed 2026-11-20)
- [x] **Phase 2: Fundação da Extensão Chrome MV3 & Conexão Localhost** - Extensão Manifest V3 com Service Worker, polling via chrome.alarms e controle de abas. (completed 2026-11-20)
- [x] **Phase 3: Automação DOM no Gemini Web & Aprovação de Plano** - Content script para checar sessão, ativar Deep Research, enviar prompt e auto-aprovar o plano. (completed 2026-11-20)
- [x] **Phase 4: Monitoramento Contínuo, Extração de Markdown & Entrega** - Acompanhamento assíncrono de pesquisas longas, conversão Turndown, extração de fontes e entrega ao backend. (completed 2026-11-20)
- [x] **Phase 5: Resiliência, Tratamento de Falhas & Validação End-to-End** - Mitigação de deslogamento, timeouts, reconexão e teste completo de ponta a ponta. (completed 2026-11-20)

### Milestone v1.1 (Completed)
- [x] **Phase 6: Dashboard Web, Visualização de Execuções e Gerenciamento de Fila** - Interface gráfica web servida pelo FastAPI com listagem em tempo real de tarefas, renderizador de relatório/fontes em Markdown, detalhes de erros e remoção de tarefas da fila. (completed 2026-11-20)

---

## Phase Details

### Phase 1: Backend Local & Fila de Tarefas (FastAPI + SQLite)
*(Completed in v1.0 — See `.planning/milestones/v1.0/phases/01-backend-local-fila-de-tarefas-fastapi-sqlite`)*

### Phase 2: Fundação da Extensão Chrome MV3 & Conexão Localhost
*(Completed in v1.0 — See `.planning/milestones/v1.0/phases/02-funda-o-da-extens-o-chrome-mv3-conex-o-localhost`)*

### Phase 3: Automação DOM no Gemini Web & Aprovação de Plano
*(Completed in v1.0 — See `.planning/milestones/v1.0/phases/03-automa-o-dom-no-gemini-web-aprova-o-de-plano`)*

### Phase 4: Monitoramento Contínuo, Extração de Markdown & Entrega
*(Completed in v1.0 — See `.planning/milestones/v1.0/phases/04-monitoramento-cont-nuo-extra-o-de-markdown-entrega`)*

### Phase 5: Resiliência, Tratamento de Falhas & Validação End-to-End
*(Completed in v1.0 — See `.planning/milestones/v1.0/phases/05-resili-ncia-tratamento-de-falhas-valida-o-end-to-end`)*

### Phase 6: Dashboard Web, Visualização de Execuções e Gerenciamento de Fila

**Goal**: Implementar a interface gráfica completa no FastAPI (`http://localhost:5000/`) permitindo visualizar todas as tarefas e seus status em tempo real, inspecionar o retorno formatado em Markdown com fontes ou mensagens de erro, e remover tarefas da fila através da UI com endpoint `DELETE /tarefas/{id}`.
**Mode:** full
**Depends on**: Phase 5 (Backend e banco SQLite existentes)
**Requirements**: DASH-01, DASH-02, DASH-03, DETAIL-01, DETAIL-02, DETAIL-03, QUEUE-01, QUEUE-02
**Success Criteria** (what must be TRUE):
  1. Servidor FastAPI disponibiliza rota raiz `/` servindo o Dashboard HTML/CSS/JS responsivo e moderno.
  2. Todas as tarefas cadastradas na fila são listadas dinamicamente com filtros de status e atualização automática em tempo real.
  3. Clicar em uma tarefa abre painel/modal com detalhes completos: retorno com Markdown renderizado visualmente, lista de fontes citadas e metadados (tempo, timestamps).
  4. Tarefas que falharam ou sofreram timeout exibem o motivo e logs de erro com clareza.
  5. Usuário pode remover/cancelar tarefas da fila com clique em botão e confirmação, com endpoint `DELETE /tarefas/{id}` excluindo a tarefa no SQLite.
  6. Testes automatizados validam o endpoint `DELETE /tarefas/{id}` e o carregamento do Dashboard.

---

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Backend Local & Fila de Tarefas (FastAPI + SQLite) | 2/2 | Complete | 2026-11-20 |
| 2. Fundação da Extensão Chrome MV3 & Conexão Localhost | 2/2 | Complete | 2026-11-20 |
| 3. Automação DOM no Gemini Web & Aprovação de Plano | 2/2 | Complete | 2026-11-20 |
| 4. Monitoramento Contínuo, Extração de Markdown & Entrega | 2/2 | Complete | 2026-11-20 |
| 5. Resiliência, Tratamento de Falhas & Validação End-to-End | 1/1 | Complete | 2026-11-20 |
| 6. Dashboard Web, Visualização de Execuções e Gerenciamento de Fila | 2/2 | Complete | 2026-11-20 |
