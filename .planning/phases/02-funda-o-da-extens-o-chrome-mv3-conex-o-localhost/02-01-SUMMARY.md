---
phase: 02-funda-o-da-extens-o-chrome-mv3-conex-o-localhost
plan: 01
subsystem: extension-core
tags:
  - manifest-v3
  - chrome-extension
  - storage
  - api-client
requirements:
  - EXT-01
duration_minutes: 5
completed_at: "2026-11-20T15:58:40Z"
---

# Plan 02-01 Summary: Fundação da Extensão Chrome MV3 & Conexão Localhost

## Executive Summary
Implementada a fundação da Extensão Chrome em Manifest V3 (MV3), estabelecendo o manifesto com permissões mínimas (`alarms`, `storage`, `tabs`), módulos de configuração, persistência resiliente em `chrome.storage.local` e cliente de API para o backend local com timeouts defensivos. Criada a infraestrutura de testes unitários com mocks das APIs Chrome via Node.js nativo e testes pytest de conformidade do manifesto.

## Key Changes
- `extension/manifest.json`: Manifesto Manifest V3 declarando permissões estritas (`alarms`, `storage`, `tabs`) e host permissions restritos para `localhost:5000`, `127.0.0.1:5000` e `gemini.google.com`. Service worker configurado com `"type": "module"`.
- `extension/background/config.js`: Constantes de configuração para API base, nome do alarme, intervalo de polling e timeouts.
- `extension/background/state.js`: Gerenciador assíncrono de estado sobre `chrome.storage.local` garantindo sobrevivência à suspensão do Service Worker.
- `extension/background/api.js`: Cliente HTTP defensivo com `AbortController` (timeout de 5s) para consulta de tarefas (`fetchNextTask`), reporte de falhas (`reportTaskFailure`) e conclusão (`completeTask`).
- `extension/tests/mocks/chrome.js`: Mock in-memory completo das APIs `chrome.storage.local`, `chrome.alarms`, `chrome.tabs` e `chrome.runtime`.
- `extension/tests/api_state.test.js`: Suíte de 8 testes unitários para persistência de estado e chamadas de API.
- `backend/tests/test_extension_manifest.py`: Teste pytest com 5 asserções de validação e segurança do `manifest.json`.

## Verification Results
- `pytest backend/tests/test_extension_manifest.py -v`: 5 passed
- `node --test extension/tests/api_state.test.js`: 8 passed
- Suíte completa `pytest`: 16 passed

## Self-Check: PASSED
- `extension/manifest.json` existe: SIM
- `extension/background/config.js` existe: SIM
- `extension/background/api.js` existe: SIM
- `extension/background/state.js` existe: SIM
- Commits presentes no histórico git: SIM (`7cd34c5`)
