---
phase: quick
plan: 261213-lgu
subsystem: backend
tags: [pm2, uvicorn, daemon, process-manager]
provides:
  - "Configuração declarativa PM2 em ecosystem.config.cjs para backend/run.py (app extensao-gemini-backend)"
  - "Controle da flag RELOAD via variável de ambiente em backend/run.py (desativada sob PM2 para shutdown gracioso)"
  - "Processo ativo e persistido em ~/.pm2/dump.pm2 via pm2 save"
affects:
  - backend/run.py
  - ecosystem.config.cjs
  - README.md
status: complete
completed: 2026-12-13
---

# Quick Task 261213-lgu: Gerenciar backend/run.py via PM2

## Resumo das Alterações
- **`backend/run.py`**: Adicionado suporte à variável de ambiente `RELOAD` (padrão `true` para execução manual local; configurada como `false` no PM2 para evitar processos filhos do reloader e garantir `SIGINT`/`SIGTERM` graciosos).
- **`ecosystem.config.cjs`**: Criada configuração PM2 do serviço `extensao-gemini-backend` executando `backend/run.py` em modo `fork` (`instances: 1`, `autorestart: true`, `interpreter_args: "-u"`, `PYTHONUNBUFFERED=1`, `RELOAD=false`), detectando automaticamente o interpretador Python da virtualenv (`venv/bin/python`, `.venv/bin/python`, `backend/.venv/bin/python` ou fallback `python3`).
- **`README.md`**: Documentados os comandos de operação via PM2 e a variável de ambiente `RELOAD`.

## Verificação
- `pm2 start ecosystem.config.cjs` e `pm2 save` concluídos (`extensao-gemini-backend` online e salvo em `/home/gustavo/.pm2/dump.pm2`).
- `GET http://127.0.0.1:5000/health` retornou `200 OK` (`{"status":"ok"}`) antes e após `pm2 restart extensao-gemini-backend`, com shutdown gracioso confirmado nos logs.
- `./venv/bin/pytest backend/tests/ -v`: 28/28 testes passaram.
