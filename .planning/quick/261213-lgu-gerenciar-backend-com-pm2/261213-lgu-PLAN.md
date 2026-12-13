---
phase: quick
plan: 261213-lgu
type: execute
wave: 1
depends_on: []
files_modified:
  - backend/run.py
  - ecosystem.config.cjs
  - README.md
autonomous: true
---

# Quick Task 261213-lgu: Gerenciar backend/run.py via PM2

## Objective
Configurar e colocar o servidor FastAPI (`backend/run.py`) sob gerenciamento do PM2 com configuração declarativa (`ecosystem.config.cjs`), desligando o reloader do Uvicorn quando rodando via PM2 para evitar processos órfãos, e persistir o processo na lista salva do PM2 (`pm2 save`).

## Tasks

1. **Ajustar `backend/run.py` e criar `ecosystem.config.cjs`**
   - Tornar `reload` configurável via variável de ambiente `RELOAD` em `backend/run.py` (padrão `true` para uso manual em desenvolvimento, `false` no PM2).
   - Criar `ecosystem.config.cjs` na raiz do projeto configurando o app `extensao-gemini-backend` apontando para `backend/run.py`, detectando automaticamente o Python da virtualenv (`venv/bin/python`, `.venv/bin/python`, `backend/.venv/bin/python`), com `RELOAD=false`, `PYTHONUNBUFFERED=1`, `exec_mode: "fork"`, `instances: 1`, `autorestart: true`.
   - Documentar comandos PM2 no `README.md`.

2. **Iniciar e persistir no PM2 + verificar funcionamento**
   - Executar `pm2 start ecosystem.config.cjs` e `pm2 save`.
   - Validar `GET http://127.0.0.1:5000/health`, `pm2 status`, `pm2 restart extensao-gemini-backend` e suite `pytest backend/tests/ -v`.
