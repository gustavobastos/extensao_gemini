# Gemini Web Deep Research Bridge

## What This Is

Uma ponte desacoplada e 100% autônoma entre uma aplicação backend local e a interface web do Google Gemini (`gemini.google.com`), permitindo disparar pesquisas aprofundadas (*Deep Research*), aprovar automaticamente planos de pesquisa intermediários gerados pela UI, extrair o relatório final em Markdown com metadados e fontes citadas, e entregá-lo via API REST para processamento local sem qualquer intervenção humana.

## Core Value

Executar pesquisas autônomas no Gemini Deep Research usando uma sessão autenticada real de usuário via Extensão Chrome (Manifest V3) sem disparar bloqueios anti-bot ou requerer automação externa de navegador/GUI.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] **EXT-01**: Extensão Chrome Manifest V3 com Service Worker (`background.js`) que realiza polling periódico (via `chrome.alarms`) em backend local buscando novas tarefas.
- [ ] **EXT-02**: Abertura controlada de abas do Gemini Web em background quando houver tarefa pendente e comunicação via `chrome.tabs.sendMessage`.
- [ ] **DOM-01**: Content script (`content.js`) injetado em `gemini.google.com` capaz de selecionar e ativar o modo Deep Research no input de chat.
- [ ] **DOM-02**: Submissão do prompt de pesquisa recebido do backend.
- [ ] **DOM-03**: Detecção e aprovação automática do plano de pesquisa gerado pelo Gemini Web (clique no botão de confirmação/início sem intervenção humana).
- [ ] **DOM-04**: Monitoramento em tempo real do progresso da pesquisa e detecção confiável do término da geração do relatório.
- [ ] **DOM-05**: Extração do relatório final em Markdown limpo estruturado, incluindo título e lista de links/fontes citadas.
- [ ] **API-01**: Servidor backend local de referência em Python (FastAPI) com fila de tarefas em memória/SQLite.
- [ ] **API-02**: Endpoints REST para consulta de fila (`GET /proxima-tarefa`), conclusão de tarefa (`POST /concluir-tarefa`) e reporte de erro/timeout (`POST /falha-tarefa`).
- [ ] **API-03**: Endpoint para submissão de novas pesquisas e consulta dos relatórios concluídos.
- [ ] **REL-01**: Tratamento de timeouts, falhas de rede, logout de sessão e fechamento seguro da aba após conclusão.

### Out of Scope

- Automação via Playwright, Puppeteer ou Selenium — explicitamente proibido para evitar detecção e bloqueio anti-bot.
- Automação de coordenadas de SO via PyAutoGUI ou Win32 API — explicitamente descartado para manter portabilidade e desacoplamento.
- Modificação manual de planos de pesquisa intermediários na UI v1 — automatizado para fluxo 100% unattended.

## Context

- A interface web do Gemini (`gemini.google.com`) exige sessão Google autenticada e implementa defesas ativas contra automação via WebDriver.
- O Deep Research do Gemini Web possui um fluxo assíncrono em etapas: formulação do prompt -> geração de um plano de pesquisa com botão de confirmação -> execução de múltiplas buscas na web e síntese (podendo levar de 5 a 20 minutos) -> renderização do relatório final.
- Uma extensão Chrome Manifest V3 opera dentro do contexto natural do navegador do usuário, aproveitando cookies e sessão autenticada existente de forma indetectável como bot.

## Constraints

- **Arquitetura**: Extensão Chrome Manifest V3 + Servidor Local FastAPI (`localhost:5000`).
- **Autonomia**: 100% autônomo / zero intervenção humana durante o ciclo de pesquisa.
- **Formato de Saída**: Markdown limpo acompanhado de metadados estruturados (título, fontes, timestamp, task_id).
- **Tempo de Execução**: Suporte a pesquisas de longa duração com monitoramento resiliente de estado na aba.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Extensão Chrome MV3 em vez de WebDriver/Selenium | Evitar bloqueios anti-bot do Google e reutilizar a sessão autenticada real do usuário | — Pending |
| Servidor local de referência em Python FastAPI | Simplicidade, alta performance assíncrona e fácil integração com ecossistema de dados/IA | — Pending |
| Aprovação 100% automática do plano de pesquisa | Garantir execução unattended e contínua sem depender do operador | — Pending |
| Markdown limpo + metadados JSON | Facilitar consumo downstream por outros sistemas ou armazenamento | — Pending |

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
*Last updated: 2026-11-20 after initialization*
