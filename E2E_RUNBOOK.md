# Gemini Web Deep Research Bridge — E2E Runbook

Este runbook fornece o guia operacional passo a passo para inicialização, execução, inspeção e validação ponta a ponta da ponte autônoma entre o backend local e a interface web do Google Gemini.

---

## 1. Pré-requisitos do Ambiente

- **Google Chrome** (versão 120 ou superior).
- **Python 3.11+** com ambiente virtual configurado (`.venv`).
- **Sessão autenticada do Google** ativa no navegador com acesso ao Gemini Web (`https://gemini.google.com/app`).
- Conta Google com suporte à funcionalidade **Pesquisa aprofundada** (*Deep Research*).

---

## 2. Inicialização do Backend Local

No terminal do projeto, ative o ambiente virtual e execute o servidor FastAPI na porta 5000:

```bash
# Ativação do ambiente e execução
.venv/bin/python backend/run.py
```

Ou diretamente via Uvicorn:

```bash
.venv/bin/uvicorn backend.app.main:app --host 127.0.0.1 --port 5000 --reload
```

### Verificação de Saúde
Abra outro terminal e valide o endpoint de health check:

```bash
curl -s http://127.0.0.1:5000/health
# Resposta esperada: {"status":"ok"}
```

A documentação interativa OpenAPI está disponível em:
👉 `http://127.0.0.1:5000/docs`

---

## 3. Instalação da Extensão Chrome (Manifest V3)

1. Abra o navegador Google Chrome e navegue até:
   ```
   chrome://extensions/
   ```
2. No canto superior direito, ative a chave **Modo do desenvolvedor** (*Developer mode*).
3. Clique no botão **Carregar sem compactação** (*Load unpacked*).
4. Selecione a pasta `extension/` deste projeto:
   `/home/gustavo/projetos/extensao_gemini/extension`
5. A extensão **Gemini Deep Research Bridge** aparecerá carregada.
6. Clique no link **Service Worker (Inativo / Ativo)** para abrir a janela do DevTools do Service Worker para monitorar os logs da ponte (`[Bridge SW]`).

---

## 4. Roteiro de Validação 1: Ciclo Completo com Sucesso

### Passo 1: Enfileirar uma Pesquisa
Envie uma requisição HTTP POST para criar uma nova tarefa:

```bash
curl -X POST http://127.0.0.1:5000/tarefas \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Pesquise os principais avanços científicos em computação quântica e criptografia pós-quântica em 2026."
  }'
```

**Resposta esperada (HTTP 201 Created):**
```json
{
  "id": "e3a891f2-...",
  "prompt": "Pesquise os principais avanços...",
  "status": "pendente",
  "markdown_relatorio": null,
  "fontes": null,
  "erro": null,
  "created_at": "...",
  "updated_at": "..."
}
```
*Guarde o `id` da tarefa retornado para as etapas seguintes.*

### Passo 2: Observar a Execução Autônoma no Navegador
Em até 30 segundos (ciclo do alarme do Service Worker):
1. Uma nova aba do Chrome para `https://gemini.google.com/app` será aberta automaticamente em background (`active: false`).
2. O content script detectará o usuário autenticado.
3. A ferramenta **Deep Research** / **Pesquisa aprofundada** será ativada autonomamente.
4. O prompt será injetado e enviado.
5. O card com o plano de pesquisa intermediário gerado pela UI será detectado e aprovado com um clique automático (`Start research` / `Iniciar pesquisa`).
6. O Service Worker entrará no estado `RESEARCH_IN_PROGRESS`, recebendo heartbeats periódicos a cada 15 segundos.
7. Quando o streaming terminar e o DOM estabilizar, o relatório será extraído, convertido para Markdown limpo e suas citações/links estruturados serão compilados.
8. O relatório será entregue via `POST /concluir-tarefa`.
9. A aba do Gemini será fechada automaticamente pela extensão.

### Passo 3: Recuperar o Relatório Final
Consulte a tarefa pelo ID:

```bash
curl -s http://127.0.0.1:5000/tarefas/<ID_DA_TAREFA> | jq
```

**Validação de Sucesso:**
- `status` deve ser `"concluida"`.
- `markdown_relatorio` deve conter o texto formatado completo com títulos (`#`), tópicos e seções.
- `fontes` deve ser uma lista com objetos `{"titulo": "...", "url": "..."}`.
- `erro` deve ser `null`.

---

## 5. Roteiro de Validação 2: Resiliência contra Deslogamento (`AUTH_REQUIRED`)

1. No Chrome, acesse `https://accounts.google.com/logout` para deslogar da conta Google (ou use uma janela sem perfil ativo).
2. Enfileire uma nova tarefa via `curl -X POST http://127.0.0.1:5000/tarefas -d '{"prompt": "Teste auth"}'`.
3. Ao tentar navegar para `gemini.google.com`, o Google redireciona a aba para `accounts.google.com`.
4. **Comportamento esperado:**
   - O Service Worker intercepta a URL via `chrome.tabs.onUpdated`.
   - Reporta falha imediata via `POST /falha-tarefa` com código `AUTH_REQUIRED`.
   - Fecha a aba da pesquisa imediatamente.
   - Reseta o estado interno (`clearActiveTaskState`).
5. **Verificação no backend:**
   ```bash
   curl -s http://127.0.0.1:5000/tarefas/<ID_DA_TAREFA> | jq
   ```
   - `status`: `"falha"`
   - `erro`: `"[AUTH_REQUIRED] Redirecionamento para tela de login do Google detectado"`
6. Faça login novamente no Google e enfileire uma nova tarefa para confirmar que a fila prossegue normalmente sem travamentos.

---

## 6. Roteiro de Validação 3: Watchdog e Timeouts (`TASK_TIMEOUT` / `HEARTBEAT_TIMEOUT`)

1. Se a conexão cair ou a aba do navegador travar no DOM:
   - Se nenhuma mutação e nenhum heartbeat for emitido por mais de 3 minutos durante a pesquisa ativa, o watchdog de alarme dispara `HEARTBEAT_TIMEOUT`.
   - Se a execução total ultrapassar 35 minutos, o watchdog dispara `TASK_TIMEOUT`.
2. Em qualquer situação de timeout:
   - A tarefa é marcada com `status: "falha"` no backend.
   - A aba é fechada preventivamente para liberar memória do sistema.
   - O estado do Service Worker volta para `IDLE`, permitindo o consumo de novas tarefas na fila.

---

## 7. Comandos de Verificação Automatizada

Para rodar toda a suíte de testes unitários e de integração antes de qualquer alteração:

```bash
# Testes da extensão Chrome (Node.js)
node --test extension/tests/*.test.js

# Testes da API backend e fluxos E2E (Pytest)
.venv/bin/pytest backend/tests/
```
