# Phase 2: Fundação da Extensão Chrome MV3 & Conexão Localhost - Research

**Researched:** 2026-11-20  
**Domain:** Chrome Extensions Manifest V3 / Service Worker Lifecycle / Chrome Alarms & Tabs API / Localhost Fetch  
**Confidence:** HIGH  

<user_constraints>
## User Constraints (from CONTEXT.md)

No user constraints - all decisions at the agent's discretion.
</user_constraints>

<architectural_responsibility_map>
## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Definição de Manifesto e Permissões (`manifest.json`) | Browser/Extension Manifest | Chrome Runtime | Configuração estática requerida pelo Chrome MV3 declarando permissões de APIs e domínios |
| Polling Periódico (`chrome.alarms`) | Extension Service Worker | Chrome Alarms Runtime | Desperta o Service Worker mesmo após suspensão pelo navegador para consultar novas tarefas |
| Conexão e Consulta Localhost (`fetch`) | Extension Service Worker | Localhost API (`:5000`) | Consome `GET /proxima-tarefa` do backend local com tratamento de erros de rede e resiliência |
| Gerenciamento do Ciclo de Abas (`chrome.tabs`) | Extension Service Worker | Chrome Tabs Manager | Abre `gemini.google.com/app` em background (active: false), rastreia ID e gerencia encerramento |
| Persistência de Estado Transiente | `chrome.storage.local` | Service Worker Memory | Armazena IDs de tarefas e abas ativas, sobrevivendo à suspensão natural do Service Worker MV3 |

</architectural_responsibility_map>

<research_summary>
## Summary

A Phase 2 implementa a fundação da Extensão Google Chrome em Manifest V3 (MV3), estabelecendo o canal de comunicação autônomo entre o navegador e o backend local FastAPI (`localhost:5000`). O componente central desta fase é o Service Worker (`background.js`), responsável por orquestrar o polling periódico via `chrome.alarms` e gerenciar o ciclo de vida das abas onde a automação do Gemini ocorrerá nas fases subsequentes.

Diferente do legado Manifest V2 (onde páginas de background permaneciam ativas continuamente), no Manifest V3 o Service Worker é estritamente efêmero e descarregado da memória após cerca de 30 segundos de inatividade. Por esse motivo, variáveis globais em memória não devem ser utilizadas para armazenar estado do fluxo. Toda informação crítica de execução (como `currentTaskId`, `activeTabId` e `pollingStatus`) deve ser persistida de forma confiável no `chrome.storage.local`.

Além disso, a extensão deve lidar graciosamente com o ciclo de vida das abas: ao receber uma tarefa pendente do backend, o Service Worker abre `https://gemini.google.com/app` em background (`active: false`) para não interromper a navegação visual do usuário, registra o `tabId` e monitora o evento `chrome.tabs.onRemoved` para mitigar fechamentos acidentais reportando a falha ao backend.

**Primary recommendation:** Estruturar a extensão no diretório `extension/` com `manifest.json` modular, `background.js` estruturado como módulo ES (`type: module`), sincronização contínua com `chrome.storage.local` e suíte de testes com mocks automatizados em Node.js (`node:test`) para garantir 100% de cobertura dos manipuladores de alarme, polling e abas.
</research_summary>

<standard_stack>
## Standard Stack

### Core
| Library / Technology | Version | Purpose | Why Standard |
|----------------------|---------|---------|--------------|
| Chrome Manifest V3 | MV3 (Chrome 120+) | Especificação da Extensão | Padrão obrigatório moderno do ecossistema Chromium, com sandbox de segurança estrito e modelo de Service Worker [CITED: developer.chrome.com/docs/extensions/mv3/intro] |
| Vanilla JavaScript (ES2022+) | Modern ES | Lógica do Service Worker | Zero overhead de build/bundling, compatibilidade nativa com Chrome V8 e suporte a ES Modules no worker |
| `chrome.alarms` API | MV3 Built-in | Agendamento de Polling Periódico | Único mecanismo suportado pelo Chrome para acordar periodicamente um Service Worker suspenso [CITED: developer.chrome.com/docs/extensions/reference/alarms] |
| `chrome.tabs` API | MV3 Built-in | Criação e Controle de Abas | Manipulação programática da aba do Gemini Web sem requerer automação externa de janelas |
| `chrome.storage.local` API | MV3 Built-in | Persistência Local Assíncrona | Armazena estado persistente que sobrevive à suspensão do Service Worker |

### Supporting / Testing
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:test` + `node:assert` | Node.js 20+ built-in | Testes unitários do Service Worker | Permite testar a lógica do worker (polling, transições de estado, chamadas de API) sem carregar o navegador manualmente |
| Python `pytest` | 8.3+ | Validação de conformidade do manifesto | Testa a estrutura do arquivo `manifest.json`, integridade dos schemas e compatibilidade com o backend local |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| ES Modules nativos | Webpack / Vite / Rollup | Bundlers adicionam complexidade desnecessária para uma extensão simples de poucos arquivos; ES modules nativos são suportados diretamente pelo MV3 (`background.service_worker` com `"type": "module"`) |
| `chrome.alarms` | `setInterval` / `setTimeout` contínuo | Inviável no MV3: o Chrome suspende o processo do Service Worker após 30s de inatividade, matando timers tradicionais |
| Node.js test runner | Jest / Vitest | Node.js 20 já está instalado no ambiente com `node:test` e `node:assert` embutidos, sem precisar de dependências npm extras |

</standard_stack>

<architecture_patterns>
## Architecture Patterns

### System Architecture Diagram

```mermaid
flowchart TD
    subgraph Chrome Browser Runtime
        Alarm[chrome.alarms: 'poll_queue' a cada 30s] -->|onAlarm| SW[Service Worker: background.js]
        SW -->|get / set| Storage[(chrome.storage.local)]
        SW -->|chrome.tabs.create / remove| Tab[Aba Gemini: gemini.google.com/app]
        Tab -->|chrome.tabs.onRemoved| SW
    end

    subgraph Local Environment
        SW -->|fetch GET /proxima-tarefa| API[FastAPI :5000]
        SW -->|fetch POST /falha-tarefa| API
    end
```

### Component Structure in Repository

```
extension/
├── manifest.json         # Manifesto MV3 com permissões e host_permissions
├── background/
│   ├── background.js     # Entry point do Service Worker (listeners de runtime, alarms, tabs)
│   ├── config.js         # Configurações (URL da API, alarm name, timeouts)
│   ├── api.js            # Cliente HTTP assíncrono para comunicação com localhost:5000
│   ├── state.js          # Helper para leitura/escrita no chrome.storage.local
│   └── tabManager.js     # Controle de criação, tracking e fechamento da aba do Gemini
└── tests/
    ├── mocks/
    │   └── chrome.js     # Mock das APIs chrome.alarms, chrome.tabs, chrome.storage
    └── background.test.js # Testes da máquina de estados do Service Worker
```

### State Machine Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle: Extension Loaded / Alarm Set
    Idle --> Polling: onAlarm ('poll_queue')
    Polling --> Idle: Nenhuma tarefa pendente (null)
    Polling --> Idle: Erro de conexão (FastAPI offline)
    Polling --> TaskActive: Tarefa recebida {id, prompt}
    TaskActive --> TabOpened: chrome.tabs.create(gemini)
    TabOpened --> StorageUpdated: Salva {taskId, tabId, status: 'OPENED'}
    TabOpened --> TaskFailed: chrome.tabs.onRemoved antes da conclusão
    TaskFailed --> PostFailure: POST /falha-tarefa (TAB_CLOSED_BY_USER)
    PostFailure --> Idle: Limpa estado e volta a ouvir alarmes
```

</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Anti-Pattern to Avoid | Standard Solution |
|---------|-----------------------|-------------------|
| Polling contínuo | Criar loop `while(true)` com `await sleep()` ou `setInterval` no Service Worker | Usar `chrome.alarms.create("poll_queue", { periodInMinutes: 0.5 })` e escutar `chrome.alarms.onAlarm` |
| Persistência de tarefa ativa | Guardar em variável `let currentTask = null;` no escopo do arquivo | Persistir em `chrome.storage.local.set({ activeTask: task })` e recuperar em cada despertar |
| Abertura de abas duplicadas | Abrir uma nova aba a cada tick do alarme sem verificar se já existe uma em andamento | Consultar `chrome.storage.local` antes de buscar nova tarefa e verificar se `activeTabId` ainda é válido |
| Requisições HTTP | Tentar usar bibliotecas pesadas como Axios | Usar a API nativa `fetch()` com `AbortController` para timeout defensivo |

</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### 1. Suspensão do Service Worker (Ephemerality)
- **Sintoma:** Variáveis em memória somem misteriosamente; tarefas ficam órfãs.
- **Causa:** O Chrome suspende o Service Worker após ~30s de inatividade.
- **Prevenção:** Tratar o Service Worker como stateless em relação à memória RAM. Toda informação de contexto deve ser lida/escrita via `chrome.storage.local`.

### 2. Resolução Mínima de `chrome.alarms`
- **Sintoma:** O alarme não dispara a cada 30 segundos em produção normal do Chrome.
- **Causa:** Em extensões empacotadas de produção, o Chrome limita `periodInMinutes` para no mínimo 1.0 (60s). No entanto, em Developer Mode (unpacked), o Chrome permite intervalos menores ou agendamentos sucessivos com `delayInMinutes`.
- **Prevenção:** Configurar `periodInMinutes: 0.5` para testes locais e encadear disparo defensivo, garantindo que o sistema funcione perfeitamente com ticks de 30s ou 60s sem quebrar.

### 3. Falha de Conexão com o Backend Local
- **Sintoma:** Service worker lança `Unhandled Promise Rejection` quando o FastAPI está desligado ou reiniciando.
- **Causa:** `fetch()` falha com erro de rede (Connection Refused).
- **Prevenção:** Encapsular todas as chamadas de API em blocos `try/catch`, registrar logs informativos no console (`[Bridge SW] Backend offline, skipping poll tick`) e não entrar em loop de falha.

### 4. Permissões de Host no Manifest V3
- **Sintoma:** Erro `CORS error` ou `Permission denied` ao fazer `fetch('http://localhost:5000/...')`.
- **Causa:** No MV3, permissões de domínio não vão em `permissions`, mas sim em `host_permissions`.
- **Prevenção:** Incluir explicitamente `"http://localhost:5000/*"`, `"http://127.0.0.1:5000/*"` e `"https://gemini.google.com/*"` no array `host_permissions` do `manifest.json`.

</common_pitfalls>

<code_examples>
## Code Examples

### 1. `manifest.json` com Configuração MV3 Completa
```json
{
  "manifest_version": 3,
  "name": "Gemini Web Deep Research Bridge",
  "version": "1.0.0",
  "description": "Ponte autônoma entre backend local e Gemini Web Deep Research",
  "permissions": [
    "alarms",
    "storage",
    "tabs"
  ],
  "host_permissions": [
    "http://localhost:5000/*",
    "http://127.0.0.1:5000/*",
    "https://gemini.google.com/*"
  ],
  "background": {
    "service_worker": "background/background.js",
    "type": "module"
  }
}
```

### 2. Gerenciamento do Alarme de Polling (`background.js`)
```javascript
const ALARM_NAME = "poll_gemini_queue";
const POLL_INTERVAL_MINUTES = 0.5; // 30 segundos

chrome.runtime.onInstalled.addListener(async () => {
  console.log("[Bridge SW] Extensão instalada/atualizada. Registrando alarme...");
  await chrome.alarms.clear(ALARM_NAME);
  chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: POLL_INTERVAL_MINUTES
  });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await handlePollTick();
  }
});
```

### 3. Tratamento de Tarefas e Abertura de Abas em Background
```javascript
export async function handlePollTick() {
  const state = await getLocalState();
  if (state.activeTaskId) {
    console.log(`[Bridge SW] Tarefa ${state.activeTaskId} já em execução. Ignorando tick.`);
    return;
  }

  const task = await fetchNextTask();
  if (!task || !task.id) {
    return; // Nenhuma tarefa na fila
  }

  console.log(`[Bridge SW] Nova tarefa recebida: ${task.id}. Abrindo aba do Gemini...`);
  const tab = await chrome.tabs.create({
    url: "https://gemini.google.com/app",
    active: false // Abre em background para não roubar foco
  });

  await setLocalState({
    activeTaskId: task.id,
    activePrompt: task.prompt,
    activeTabId: tab.id,
    startedAt: Date.now()
  });
}
```

### 4. Monitoramento do Fechamento de Aba
```javascript
chrome.tabs.onRemoved.addListener(async (closedTabId) => {
  const state = await getLocalState();
  if (state.activeTabId && state.activeTabId === closedTabId) {
    console.warn(`[Bridge SW] Aba ${closedTabId} foi fechada antes da conclusão da tarefa ${state.activeTaskId}!`);
    await reportTaskFailure(state.activeTaskId, "TAB_CLOSED_PREMATURELY", "A aba do Gemini foi fechada antes da extração do relatório.");
    await clearActiveTaskState();
  }
});
```

</code_examples>

## Validation Architecture

### Test Infrastructure Plan
1. **Validação do Manifesto e Schemas (Pytest)**:
   - Arquivo: `backend/tests/test_extension_manifest.py`
   - Valida existência de `extension/manifest.json`, integridade dos campos obrigatórios do MV3 (`manifest_version: 3`, `permissions` contendo `alarms`, `tabs`, `storage`, e `host_permissions` contendo `127.0.0.1:5000` e `gemini.google.com`).
2. **Validação Unitária da Lógica do Service Worker (Node.js Test Runner)**:
   - Arquivo: `extension/tests/background.test.js`
   - Testa com mocks das APIs `chrome.*`:
     - Instalação e agendamento de alarme `poll_gemini_queue`.
     - Execução de `handlePollTick` com fila vazia (sem abrir aba).
     - Execução de `handlePollTick` com tarefa pendente (chama `fetchNextTask`, abre aba via `chrome.tabs.create`, persiste estado em `chrome.storage.local`).
     - Rejeição de nova tarefa quando já existe tarefa ativa em andamento.
     - Detecção de fechamento prematuro via `chrome.tabs.onRemoved` com notificação para `POST /falha-tarefa`.
     - Resiliência quando o backend local está inacessível (não quebra nem trava o worker).

### Sampling Verification Commands
- Quick check (manifest + backend): `source .venv/bin/activate && pytest backend/tests/`
- Extension logic check: `node --test extension/tests/*.test.js`
- Full suite verification: `source .venv/bin/activate && pytest && node --test extension/tests/*.test.js`
