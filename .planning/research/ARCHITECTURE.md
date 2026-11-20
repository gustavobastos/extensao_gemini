# Architecture Research

**Domain:** Bridge Autônoma Gemini Deep Research
**Researched:** 2026-11-20
**Confidence:** HIGH

## Standard Architecture

### System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                 Servidor Backend Local (FastAPI)            │
│  - /tarefas (POST: enfileira nova pesquisa)                 │
│  - /proxima-tarefa (GET: entrega para o Chrome)            │
│  - /concluir-tarefa (POST: recebe markdown + fontes)        │
│  - /falha-tarefa (POST: reporta erros/timeouts)             │
│  - Banco de Dados SQLite (tarefas e relatórios)             │
└──────────────────────────▲───┬──────────────────────────────┘
                           │   │ HTTP REST (Polling 30s)
┌──────────────────────────┴───▼──────────────────────────────┐
│        Extensão Google Chrome (Manifest V3)                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ background.js (Service Worker)                         │ │
│  │  - chrome.alarms: gatilho a cada 30s                   │ │
│  │  - chrome.tabs: cria e gerencia abas do Gemini         │ │
│  │  - chrome.runtime.onMessage: orquestrador de eventos   │ │
│  └───────────────────────▲───┬────────────────────────────┘ │
│                          │   │ chrome.tabs.sendMessage     │
│  ┌───────────────────────┴───▼────────────────────────────┐ │
│  │ content.js (Injetado em gemini.google.com)             │ │
│  │  - Input Handler (digita prompt e seleciona Deep Res)  │ │
│  │  - Plan Observer (detecta e clica no botão de início)  │ │
│  │  - Completion Monitor (acompanha status de geração)    │ │
│  │  - Report Extractor (converte DOM para Markdown)       │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| `backend/server.py` | API REST FastAPI para gerenciar a fila e persistir relatórios | FastAPI, Pydantic, SQLite3 |
| `extension/manifest.json` | Configura permissões (`alarms`, `tabs`, `storage`, host_permissions) | Manifest V3 JSON |
| `extension/background.js` | Ciclo de vida da extensão, polling periódico e gerenciamento de abas | Service Worker ES6 |
| `extension/content.js` | Automação e extração do DOM no site `gemini.google.com` | Content Script Vanilla JS |
| `extension/turndown.js` | Biblioteca utilitária para conversão de HTML para Markdown | Injetada no content script |

## Recommended Project Structure

```
extensao_gemini/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py             # Instância FastAPI e rotas
│   │   ├── database.py         # Conexão SQLite e inicialização de tabelas
│   │   ├── models.py           # Modelos de dados e Pydantic schemas
│   │   └── services.py         # Lógica da fila de tarefas
│   ├── tests/
│   │   └── test_api.py         # Testes de integração da API
│   ├── requirements.txt        # Dependências Python
│   └── run.py                  # Script de inicialização do servidor
├── extension/
│   ├── manifest.json           # Manifesto MV3
│   ├── background.js           # Service Worker (polling & abas)
│   ├── content.js              # Script injetado no Gemini
│   ├── lib/
│   │   └── turndown.js         # Conversor HTML -> Markdown
│   └── icons/                  # Ícones da extensão
└── README.md
```

## Data Flow

### Fluxo de Execução de Tarefa

1. **Cliente / Usuário** posta uma tarefa em `POST /tarefas` no backend.
2. `background.js` acorda via alarme (`chrome.alarms`) e consulta `GET /proxima-tarefa`.
3. Se houver tarefa, `background.js` abre `https://gemini.google.com/app` em uma nova aba (`chrome.tabs.create`).
4. Quando a aba carrega, `background.js` aguarda o sinal de prontidão do `content.js` e envia os dados da tarefa via `chrome.tabs.sendMessage`.
5. `content.js`:
   - Verifica se o usuário está logado.
   - Ativa a opção **Deep Research** na barra de ferramentas.
   - Preenche o prompt e aciona o envio.
   - Observa o DOM aguardando o plano de pesquisa intermediário.
   - Clica automaticamente no botão de confirmação do plano.
   - Monitora o processamento assíncrono até o relatório ser totalmente renderizado.
   - Converte o relatório para Markdown, coleta citações/fontes e monta o payload final.
6. `content.js` envia o payload de conclusão para `background.js` via `chrome.runtime.sendMessage`.
7. `background.js` faz `POST /concluir-tarefa` para o backend local.
8. Ao receber confirmação de sucesso do backend, `background.js` fecha a aba (`chrome.tabs.remove`) e marca a extensão pronta para a próxima tarefa.

---
*Architecture research for: Gemini Web Deep Research Bridge*
*Researched: 2026-11-20*
