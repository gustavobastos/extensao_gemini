# Phase 5: Resiliência, Tratamento de Falhas & Validação End-to-End - Research

**Researched:** 2026-11-20  
**Domain:** Chrome Extension MV3 / Network & Timeout Resilience / Watchdog Architecture / Auth Detection / E2E Integration Testing  
**Confidence:** HIGH  

<user_constraints>
## User Constraints
No user constraints - all decisions at the agent's discretion.
</user_constraints>

<architectural_responsibility_map>
## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Detecção de Redirecionamento Google Auth | Service Worker (`background.js` via `chrome.tabs.onUpdated`) | `content/authDetector.js` | Abas redirecionadas para `accounts.google.com` não executam o content script do Gemini devido ao isolamento de host permissions no MV3. |
| Tratamento de Deslogamento In-Page | `content/authDetector.js` | Service Worker (`background.js`) | Identifica botões de login ou ausência de input area em páginas carregadas do Gemini Web e envia `AUTH_REQUIRED`. |
| Watchdog de Timeout Global no Service Worker | Service Worker (`background.js` / `handlePollTick`) | `state.js` (`startedAt`, `lastHeartbeatAt`) | Evita tarefas presas indefinidamente caso a aba trave, o content script falhe silenciosamente ou a pesquisa congele. |
| Timeouts Específicos de Automação DOM | `content/planApprover.js` & `content/researchMonitor.js` | `content/content.js` | Controla prazos de aprovação de plano (60s) e monitoramento de streaming de pesquisa (30 min) com emissão de `TASK_FAILED`. |
| Resiliência de Comunicação HTTP com Retry | `background/api.js` | FastAPI Backend | Implementa retry com backoff para chamadas críticas (`/concluir-tarefa`, `/falha-tarefa`). |
| Validação Integrada End-to-End | Testes Node.js (`e2e_resilience.test.js`) & Testes Python (`test_e2e_integration.py`) | Fila FastAPI & SQLite | Garante que todo o ciclo de vida (sucesso, timeout, auth_error) transite os estados da tarefa de forma atômica e confiável. |

</architectural_responsibility_map>

<research_summary>
## Summary

A Fase 5 consolida a robustez operacional do Gemini Web Deep Research Bridge, atendendo diretamente aos requisitos **REL-01** (timeouts e falhas de rede) e **REL-02** (detecção de auth/logout) e validando o ciclo autônomo completo:

1. **Detecção de Autenticação em Múltiplas Camadas (REL-02)**:
   - **Camada do Service Worker (`chrome.tabs.onUpdated`)**: Se o usuário não estiver logado, navegar para `https://gemini.google.com/app` aciona um redirecionamento 302 do Google para `https://accounts.google.com/signin/v2/...`. Como o content script só tem permissão para `gemini.google.com/*`, ele nunca executa em `accounts.google.com`. O listener `chrome.tabs.onUpdated` no Service Worker monitora mudanças de URL da aba ativa; detectando `accounts.google.com`, imediatamente notifica `reportTaskFailure(taskId, "AUTH_REQUIRED", ...)`, fecha a aba e limpa o estado.
   - **Camada do Content Script (`authDetector.js`)**: Caso a página do Gemini carregue sem redirecionamento, mas apresente botões "Sign in" / "Fazer login" ou não contenha a caixa de prompt autenticada, despacha `AUTH_REQUIRED` para o Service Worker, que fecha a aba e atualiza o backend.

2. **Watchdog e Hierarquia de Timeouts (REL-01)**:
   - **DOM Level**: `planApprover.js` limita a espera do card de pesquisa a 60 segundos (`PLAN_APPROVAL_TIMEOUT`). `researchMonitor.js` limita o streaming a 30 minutos (`RESEARCH_TIMEOUT`), emitindo heartbeats a cada 15 segundos.
   - **Service Worker Level**: Durante cada tick de alarme (`handlePollTick`), se houver uma tarefa ativa (`state.activeTaskId`), o Service Worker calcula o tempo decorrido desde `startedAt` e desde `lastHeartbeatAt`. Se exceder o tempo limite (ex.: 35 min totais ou 3 min sem heartbeats durante `RESEARCH_IN_PROGRESS`), assume que a aba congelou ou o processo caiu, chama `reportTaskFailure(taskId, "TASK_TIMEOUT", ...)`, remove a aba e libera a fila para reprocessamento.

3. **Resiliência de Rede & Retries**:
   - Falhas transitórias de conexão local (`fetch failed` ou timeout de rede) em `reportTaskFailure` e `completeTask` recebem retries curtos com jitter/backoff, minimizando perda de relatórios gerados com sucesso.
   - Limpeza garantida de recursos (`tabManager.closeGeminiTab`) tanto no sucesso quanto em qualquer ramo de exceção.

4. **Validação End-to-End**:
   - Criação de suíte de testes de resiliência e integração E2E que exercita:
     a) Ciclo de sucesso completo: enfileiramento -> fetch da tarefa -> DOM aprovado -> streaming -> extração Markdown/fontes -> conclusão -> aba fechada -> banco com status `concluida`.
     b) Ciclo de falha de autenticação: detecção de redirect para `accounts.google.com` -> reporte `AUTH_REQUIRED` -> tarefa em `falha` -> aba fechada -> fila liberada.
     c) Ciclo de timeout: estouro de limite de tempo -> reporte `TASK_TIMEOUT` -> tarefa em `falha` -> aba fechada -> fila liberada.
   - Roteiro operacional (`E2E_RUNBOOK.md`) documentando o passo a passo para execução ao vivo no Chrome com o Gemini Web real.

</research_summary>

<standard_stack>
## Standard Stack

### Core
| Library / Technology | Version | Purpose | Why Standard |
|----------------------|---------|---------|--------------|
| `chrome.tabs.onUpdated` | Chrome MV3 Standard | Monitoramento de navegação e redirecionamento de URL | Permite interceptar URLs fora do escopo do content script (`accounts.google.com`) |
| Service Worker Watchdog | Vanilla JS / `chrome.alarms` | Detecção de tarefas zumbis e estouro de timeout global | Garante auto-recuperação do sistema sem intervenção manual |
| AbortController + Retries | Modern Web API | Requisições HTTP com controle de timeout e retry exponencial | Evita conexões penduradas e perdas por indisponibilidade transitória |
| FastAPI & aiosqlite | Current Stack | Persistência atômica e consulta do ciclo de vida | Base de dados de tarefas e relatórios já implementada |

### Testing
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:test` + `node:assert` | Node.js built-in | Testes de integração de Service Worker e Content Script | Validação rápida de todos os cenários de falha e resiliência |
| `pytest` + `httpx` + `pytest-asyncio` | Python 3.14 | Testes de integração de API e fluxos de estado ponta a ponta | Validação dos estados do banco de dados SQLite pós-falhas |

</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Resilience & Failure Flow
```mermaid
flowchart TD
    A[Início: Tarefa Recebida] --> B[Abre Aba do Gemini]
    B --> C{Monitoramento chrome.tabs.onUpdated}
    C -- Redirecionou para accounts.google.com --> D[Falha: AUTH_REQUIRED]
    C -- Permanece no gemini.google.com --> E[Injeção Content Script]
    
    E --> F{authDetector.checkAuthentication}
    F -- Não autenticado --> D
    F -- Autenticado --> G[Seleciona Deep Research]
    
    G -- Falha ao selecionar --> H[Falha: DEEP_RESEARCH_UNAVAILABLE]
    G -- Sucesso --> I[Injeta Prompt]
    
    I --> J{watchAndApprovePlan - 60s}
    J -- Timeout --> K[Falha: PLAN_APPROVAL_TIMEOUT]
    J -- Aprovado --> L[watchResearchCompletion - 30min]
    
    L -- Heartbeats periódicos --> M[Atualiza lastHeartbeatAt no SW]
    L -- Timeout DOM ou SW Watchdog --> N[Falha: RESEARCH_TIMEOUT]
    L -- Concluído --> O[Extrai Markdown e Fontes]
    
    O --> P[POST /concluir-tarefa com Retry]
    P -- Sucesso --> Q[Fecha Aba & Libera Fila]
    
    D --> R[POST /falha-tarefa & Fecha Aba & Libera Fila]
    H --> R
    K --> R
    N --> R
```

### Component Structure
```
extension/
├── background/
│   ├── background.js          # Adiciona tab navigation listener (chrome.tabs.onUpdated) e SW watchdog
│   ├── api.js                 # Adiciona retry defensivo com backoff em requisições
│   ├── config.js              # Configura MAX_TASK_TIMEOUT_MS, HEARTBEAT_TIMEOUT_MS, RETRY_ATTEMPTS
│   ├── state.js               # Adiciona rastreio de lastHeartbeatAt
│   └── tabManager.js          # Adiciona suporte a monitoramento e cleanup seguro
├── content/
│   ├── authDetector.js        # Reforço de regras de login
│   ├── content.js             # Propagação estruturada de erros e fechamento coordenado
│   └── researchMonitor.js     # Heartbeats com timestamp e tratamento de timeout
backend/
├── tests/
│   └── test_e2e_integration.py # Testes de integração FastAPI cobrindo fluxos de falha e sucesso
extension/
└── tests/
    └── e2e_resilience.test.js  # Suíte E2E emulando o ciclo do Service Worker com falhas
```

</architecture_patterns>

<validation_architecture>
## Validation Architecture

### Verification Strategy
- **Unit & Integration Tests (Node.js)**:
  - `extension/tests/e2e_resilience.test.js`:
    1. Redirecionamento da aba para `accounts.google.com` dispara `AUTH_REQUIRED` para `POST /falha-tarefa`, fecha a aba e limpa o estado.
    2. Detecção in-page de deslogamento pelo `authDetector.js` notifica o SW e reporta `AUTH_REQUIRED`.
    3. Timeout de aprovação de plano (60s) reporta `PLAN_APPROVAL_TIMEOUT` e fecha a aba.
    4. Timeout de monitoramento de pesquisa (ou watchdog de heartbeat) reporta `RESEARCH_TIMEOUT` ou `TASK_TIMEOUT` e fecha a aba.
    5. Retry de conexão com o backend local quando o servidor oscila temporariamente.
- **Backend Integration Tests (Pytest)**:
  - `backend/tests/test_e2e_integration.py`:
    1. Simula ciclo completo: enfileirar tarefa -> buscar tarefa (`em_progresso`) -> simular erro `AUTH_REQUIRED` -> verificar status `falha` com código correto.
    2. Simula ciclo de timeout -> verificar status `falha` e desbloqueio para nova tarefa subsequente.
- **Test Commands**:
  - `node --test extension/tests/*.test.js`
  - `.venv/bin/pytest backend/tests/`

</validation_architecture>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Anti-Pattern to Avoid | Standard Solution |
|---------|-----------------------|-------------------|
| Detecção de redirect para login | Confiar exclusivamente no content script | Usar `chrome.tabs.onUpdated` no Service Worker para interceptar domínios fora de `gemini.google.com` |
| Tarefas zumbis presas | Confiar apenas em timeouts síncronos na aba | Service Worker watchdog em `handlePollTick` verificando `startedAt` e `lastHeartbeatAt` |
| Retry de requisições | Laço `while(true)` sem atraso ou com `sleep` síncrono | Função de retry assíncrona com `setTimeout` exponencial e teto máximo |

</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### 1. Injeção de Content Script em `accounts.google.com`
- **Sintoma:** Ao ser redirecionado para a tela de login do Google, a extensão não responde e fica travada até o timeout.
- **Causa:** O `manifest.json` restringe `matches` a `https://gemini.google.com/*`. Scripts não são injetados em domínios de terceiros ou login.
- **Prevenção:** O Service Worker deve escutar `chrome.tabs.onUpdated` e verificar se a aba ativa da tarefa navegou para `accounts.google.com`.

### 2. Service Worker suspenso durante pesquisa longa
- **Sintoma:** O Service Worker do MV3 é suspenso após 30s de inatividade. Se o content script não enviar mensagens periódicas, o SW não saberá o status.
- **Prevenção:** O content script envia mensagens de `HEARTBEAT` a cada 15-30s, acordando o SW para atualizar `lastHeartbeatAt` em `chrome.storage.local`.

### 3. Falha ao fechar aba após erro
- **Sintoma:** Abas com erro de autenticação ou timeout permanecem abertas poluindo a área de trabalho do usuário.
- **Prevenção:** Tanto no handler de `AUTH_REQUIRED` quanto em `TASK_FAILED` e watchdog timeouts, chamar `closeGeminiTab(state.activeTabId)`.

</common_pitfalls>

## RESEARCH COMPLETE
