# Roadmap: Gemini Web Deep Research Bridge

## Overview

Este roadmap estrutura a construção de uma ponte 100% autônoma entre uma fila local em Python FastAPI e a interface web do Google Gemini (Deep Research) usando uma Extensão Chrome Manifest V3. O desenvolvimento segue a abordagem **Vertical MVP**, entregando em cada fase uma capacidade funcional e testável de ponta a ponta.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Backend Local & Fila de Tarefas (FastAPI + SQLite)** - Servidor REST com banco SQLite, gerenciamento de status de tarefas e endpoints de integração. (completed 2026-11-20)
- [x] **Phase 2: Fundação da Extensão Chrome MV3 & Conexão Localhost** - Extensão Manifest V3 com Service Worker, polling via chrome.alarms e controle de abas. (completed 2026-11-20)
- [x] **Phase 3: Automação DOM no Gemini Web & Aprovação de Plano** - Content script para checar sessão, ativar Deep Research, enviar prompt e auto-aprovar o plano. (completed 2026-11-20)
- [x] **Phase 4: Monitoramento Contínuo, Extração de Markdown & Entrega** - Acompanhamento assíncrono de pesquisas longas, conversão Turndown, extração de fontes e entrega ao backend. (completed 2026-11-20)
- [x] **Phase 5: Resiliência, Tratamento de Falhas & Validação End-to-End** - Mitigação de deslogamento, timeouts, reconexão e teste completo de ponta a ponta. (completed 2026-11-20)

## Phase Details

### Phase 1: Backend Local & Fila de Tarefas (FastAPI + SQLite)

**Goal**: Estabelecer a infraestrutura de backend local com endpoints REST para gerenciar a fila de tarefas e persistir os relatórios em SQLite.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: API-01, API-02, API-03
**Success Criteria** (what must be TRUE):

  1. Servidor FastAPI inicializa em `localhost:5000` com banco de dados SQLite persistente.
  2. Endpoint `POST /tarefas` enfileira pesquisas com status `pendente` e `GET /tarefas/{id}` retorna o estado/relatório da tarefa.
  3. Endpoints `GET /proxima-tarefa` (atômico), `POST /concluir-tarefa` e `POST /falha-tarefa` respondem aos contratos da extensão.
  4. Suíte de testes unitários com pytest passa cobrindo todo o ciclo de vida das tarefas.

**Plans**: 2 plans

Plans:
**Wave 1**

- [x] 01-01: Modelagem de dados SQLite, schemas Pydantic e configuração da aplicação FastAPI.

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02: Implementação dos endpoints da fila, lógica de transição de estados e testes com pytest.

### Phase 2: Fundação da Extensão Chrome MV3 & Conexão Localhost

**Goal**: Criar a extensão Google Chrome (Manifest V3) capaz de comunicar-se com o backend local via polling periódico e controlar o ciclo de vida de abas do Gemini Web.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: EXT-01, EXT-02, EXT-03
**Success Criteria** (what must be TRUE):

  1. Extensão carrega no Chrome sem avisos ou erros no manifesto (`manifest.json` MV3).
  2. Service Worker acorda via `chrome.alarms` e consulta com sucesso `GET /proxima-tarefa` em `localhost:5000`.
  3. Service Worker abre aba `https://gemini.google.com/app` em background ao detectar tarefa e gerencia seu ID de aba.

**Plans**: 2 plans

Plans:

**Wave 1**

- [x] 02-01: Criação da estrutura da extensão MV3, manifesto com permissões adequadas e Service Worker base.

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02: Implementação do alarme de polling periódico e mecanismo de abertura/fechamento de abas.

### Phase 3: Automação DOM no Gemini Web & Aprovação de Plano

**Goal**: Implementar o content script injetado em `gemini.google.com` para validar sessão, selecionar o modo Deep Research, injetar o prompt e aprovar automaticamente o plano de pesquisa.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: DOM-01, DOM-02, DOM-03, DOM-04
**Success Criteria** (what must be TRUE):

  1. Content script valida se a página do Gemini está carregada e o usuário autenticado.
  2. Opção Deep Research é selecionada automaticamente na barra de ferramentas do chat.
  3. Prompt é inserido e submetido acionando os eventos DOM nativos necessários.
  4. Card com o plano de pesquisa intermediário gerado pela UI é detectado e o botão de confirmação/início é clicado automaticamente.

**Plans**: 2 plans

Plans:

**Wave 1**

- [x] 03-01: Injeção de content script, verificação de sessão e seleção resiliente da ferramenta Deep Research.

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02: Injeção sintética do prompt, submissão e observador com clique automático no plano de pesquisa.

### Phase 4: Monitoramento Contínuo, Extração de Markdown & Entrega

**Goal**: Monitorar a execução assíncrona de longa duração da pesquisa, extrair o relatório final em Markdown limpo com metadados/fontes e reportar ao backend.
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: DOM-05, DOM-06, DOM-07
**Success Criteria** (what must be TRUE):

  1. Content script monitora o progresso da pesquisa (5 a 20 min) sem perda de contexto ou interrupção.
  2. Conclusão da geração é detectada com confiabilidade no DOM.
  3. Conteúdo HTML do relatório é convertido para Markdown limpo via biblioteca Turndown.
  4. Lista de fontes/links citados é extraída e o payload completo é entregue ao Service Worker e enviado via `POST /concluir-tarefa`.

**Plans**: 2 plans

Plans:

**Wave 1**

- [x] 04-01: Monitoramento assíncrono do DOM até conclusão e integração da biblioteca Turndown.

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04-02: Extração estruturada de citações/fontes, montagem do payload e envio para o backend com fechamento da aba.

### Phase 5: Resiliência, Tratamento de Falhas & Validação End-to-End

**Goal**: Implementar proteções contra falhas (logout, timeout, erro de rede) e validar o ciclo autônomo completo de ponta a ponta.
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: REL-01, REL-02
**Success Criteria** (what must be TRUE):

  1. Redirecionamento para tela de login ou ausência de auth reporta código de erro `AUTH_REQUIRED` para `POST /falha-tarefa`.
  2. Timeout de pesquisa reporta falha com liberação da fila para reprocessamento.
  3. Teste de validação ponta a ponta (E2E) confirma o ciclo completo autônomo sem intervenção manual.

**Plans**: 1 plan

Plans:

- [x] 05-01: Tratamento de exceções, detecção de auth, timeouts e roteiro de validação end-to-end.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Backend Local & Fila de Tarefas (FastAPI + SQLite) | 2/2 | Complete | 2026-11-20 |
| 2. Fundação da Extensão Chrome MV3 & Conexão Localhost | 2/2 | Complete | 2026-11-20 |
| 3. Automação DOM no Gemini Web & Aprovação de Plano | 2/2 | Complete | 2026-11-20 |
| 4. Monitoramento Contínuo, Extração de Markdown & Entrega | 2/2 | Complete | 2026-11-20 |
| 5. Resiliência, Tratamento de Falhas & Validação End-to-End | 1/1 | Complete | 2026-11-20 |
