---
phase: 02-funda-o-da-extens-o-chrome-mv3-conex-o-localhost
plan: 02
subsystem: extension-core
tags:
  - alarms
  - tab-management
  - service-worker
  - polling
requirements:
  - EXT-02
  - EXT-03
duration_minutes: 6
completed_at: "2026-11-20T16:00:20Z"
---

# Plan 02-02 Summary: Service Worker com chrome.alarms, Polling e Tab Lifecycle

## Executive Summary
Implementado o Service Worker central da extensão (`background.js`) e o gerenciador de abas (`tabManager.js`). A extensão agenda ticks periódicos de polling via `chrome.alarms`, consome tarefas em `GET /proxima-tarefa` do backend local, abre a interface do Gemini Web em background (`active: false`) para não roubar o foco do usuário, rastreia o estado da aba no `chrome.storage.local` e monitora `chrome.tabs.onRemoved` para notificar `POST /falha-tarefa` com `TAB_CLOSED_PREMATURELY` caso a aba seja encerrada acidentalmente.

## Key Changes
- `extension/background/tabManager.js`: Módulo com `openGeminiTab` (força `active: false`), `closeGeminiTab` e `isTabOpen` com tratamento defensivo de erros.
- `extension/background/background.js`: Service worker configurado com listeners para `chrome.runtime.onInstalled` (criação do alarme `poll_gemini_queue`), `chrome.alarms.onAlarm` (execução de `handlePollTick`) e `chrome.tabs.onRemoved` (detecção de encerramento prematuro com `handleTabRemoved`).
- `extension/tests/tab_lifecycle.test.js`: Testes unitários para criação com `active: false`, fechamento e checagem de abas.
- `extension/tests/background.test.js`: Testes unitários para agendamento de alarme, polling com fila vazia, abertura de aba ao receber tarefa, controle estrito de concorrência e notificação de falha em caso de fechamento acidental de aba.

## Verification Results
- `node --test extension/tests/tab_lifecycle.test.js`: 5 passed
- `node --test extension/tests/background.test.js`: 6 passed
- `node --test extension/tests/*.test.js`: 19 passed (100% da suíte de extensão)
- `pytest`: 16 passed (100% da suíte Python)

## Self-Check: PASSED
- `extension/background/tabManager.js` existe: SIM
- `extension/background/background.js` existe: SIM
- Todos os testes unitários passando: SIM
- Commits presentes no histórico git: SIM (`0f89305`)
