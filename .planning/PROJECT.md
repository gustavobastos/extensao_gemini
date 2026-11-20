# Gemini Web Deep Research Bridge

## Current Milestone: v1.1 Dashboard Web & Gerenciamento de Fila

**Goal:** Fornecer uma interface gráfica web intuitiva servida diretamente pelo FastAPI para monitoramento de tarefas, visualização dos relatórios gerados e gerenciamento/remoção de itens da fila.

**Target features:**
- Dashboard web local servido pelo FastAPI (HTML5 / Vanilla JS / CSS)
- Listagem e detalhamento de tarefas com status de execução em tempo real
- Visualização do retorno da chamada (relatório final, erro/timeout, metadados e fontes)
- Ação para remover/cancelar tarefas da fila com endpoint backend correspondente

## What This Is

Uma ponte desacoplada e 100% autônoma entre uma aplicação backend local e a interface web do Google Gemini (`gemini.google.com`), permitindo disparar pesquisas aprofundadas (*Deep Research*), aprovar automaticamente planos de pesquisa intermediários gerados pela UI, extrair o relatório final em Markdown com metadados e fontes citadas, e entregá-lo via API REST para processamento local sem qualquer intervenção humana.

## Core Value

Executar pesquisas autônomas no Gemini Deep Research usando uma sessão autenticada real de usuário via Extensão Chrome (Manifest V3) sem disparar bloqueios anti-bot ou requerer automação externa de navegador/GUI.

## Requirements

### Validated

- [x] **EXT-01**: Extensão Chrome Manifest V3 com Service Worker (`background.js`) que realiza polling periódico (via `chrome.alarms`) em backend local buscando novas tarefas. *(Validated in Milestone v1.0)*
- [x] **EXT-02**: Abertura controlada de abas do Gemini Web em background quando houver tarefa pendente e comunicação via `chrome.tabs.sendMessage`. *(Validated in Milestone v1.0)*
- [x] **DOM-01**: Content script (`content.js`) injetado em `gemini.google.com` capaz de selecionar e ativar o modo Deep Research no input de chat. *(Validated in Milestone v1.0)*
- [x] **DOM-02**: Submissão do prompt de pesquisa recebido do backend. *(Validated in Milestone v1.0)*
- [x] **DOM-03**: Detecção e aprovação automática do plano de pesquisa gerado pelo Gemini Web (clique no botão de confirmação/início sem intervenção humana). *(Validated in Milestone v1.0)*
- [x] **DOM-04**: Monitoramento em tempo real do progresso da pesquisa e detecção confiável do término da geração do relatório. *(Validated in Milestone v1.0)*
- [x] **DOM-05**: Extração do relatório final em Markdown limpo estruturado, incluindo título e lista de links/fontes citadas. *(Validated in Milestone v1.0)*
- [x] **API-01**: Servidor backend local de referência em Python (FastAPI) com fila de tarefas em memória/SQLite. *(Validated in Milestone v1.0)*
- [x] **API-02**: Endpoints REST para consulta de fila (`GET /proxima-tarefa`), conclusão de tarefa (`POST /concluir-tarefa`) e reporte de erro/timeout (`POST /falha-tarefa`). *(Validated in Milestone v1.0)*
- [x] **API-03**: Endpoint para submissão de novas pesquisas e consulta dos relatórios concluídos. *(Validated in Milestone v1.0)*
- [x] **REL-01**: Tratamento de timeouts, falhas de rede, logout de sessão e fechamento seguro da aba após conclusão. *(Validated in Milestone v1.0)*

### Active

- [ ] **UI-01**: Interface gráfica web (Dashboard) servida pelo FastAPI (HTML/CSS/JS) acessível localmente no navegador.
- [ ] **UI-02**: Listagem interativa das tarefas na fila com filtros e exibição de status em tempo real.
- [ ] **UI-03**: Visualizador de retorno de execução (relatório final renderizado em Markdown, fontes/links e logs de erro/timeout).
- [ ] **UI-04**: Funcionalidade de remoção/cancelamento de tarefas da fila diretamente pela UI.
- [ ] **API-04**: Endpoint REST para deleção/cancelamento de tarefas no backend (`DELETE /tarefas/{id}`).

### Out of Scope

- Automação via Playwright, Puppeteer ou Selenium — explicitamente proibido para evitar detecção e bloqueio anti-bot.
- Automação de coordenadas de SO via PyAutoGUI ou Win32 API — explicitamente descartado para manter portabilidade e desacoplamento.
- Modificação manual de planos de pesquisa intermediários na UI v1 — automatizado para fluxo 100% unattended.
- Autenticação de múltiplos usuários na UI (single-tenant local para uso de desenvolvimento/pessoal).

## Context

- A interface web do Gemini (`gemini.google.com`) exige sessão Google autenticada e implementa defesas ativas contra automação via WebDriver.
- O Deep Research do Gemini Web possui um fluxo assíncrono em etapas: formulação do prompt -> geração de um plano de pesquisa com botão de confirmação -> execução de múltiplas buscas na web e síntese (podendo levar de 5 a 20 minutos) -> renderização do relatório final.
- Uma extensão Chrome Manifest V3 opera dentro do contexto natural do navegador do usuário, aproveitando cookies e sessão autenticada existente de forma indetectável como bot.
- O FastAPI serve endpoints REST e pode servir estáticos/templates HTML sem build steps adicionais.

## Constraints

- **Arquitetura**: Extensão Chrome Manifest V3 + Servidor Local FastAPI (`localhost:5000`).
- **Autonomia**: 100% autônomo / zero intervenção humana durante o ciclo de pesquisa.
- **Formato de Saída**: Markdown limpo acompanhado de metadados estruturados (título, fontes, timestamp, task_id).
- **Tempo de Execução**: Suporte a pesquisas de longa duração com monitoramento resiliente de estado na aba.
- **UI Stack**: HTML5 / CSS / Vanilla JS servido pelo FastAPI sem dependências de bundle complexo.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Extensão Chrome MV3 em vez de WebDriver/Selenium | Evitar bloqueios anti-bot do Google e reutilizar a sessão autenticada real do usuário | Validated in v1.0 |
| Servidor local de referência em Python FastAPI | Simplicidade, alta performance assíncrona e fácil integração com ecossistema de dados/IA | Validated in v1.0 |
| Aprovação 100% automática do plano de pesquisa | Garantir execução unattended e contínua sem depender do operador | Validated in v1.0 |
| Markdown limpo + metadados JSON | Facilitar consumo downstream por outros sistemas ou armazenamento | Validated in v1.0 |
| Dashboard Web servido diretamente pelo FastAPI | Minimizar dependências externas de frontend (React/Node) e centralizar a execução em `localhost:5000` | Approved for v1.1 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-11-20 for Milestone v1.1*
