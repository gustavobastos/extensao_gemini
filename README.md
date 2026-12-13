# Gemini Web Deep Research Bridge 🔬🤖

Uma ponte desacoplada e 100% autônoma entre aplicações locais e a interface web do **Google Gemini** (`gemini.google.com`), permitindo executar pesquisas aprofundadas (*Deep Research*), aprovar automaticamente planos de pesquisa intermediários gerados pela UI, extrair o relatório final em Markdown limpo com metadados e fontes citadas, e entregá-lo via API REST para processamento local sem qualquer intervenção humana.

---

## 🎯 O que o projeto faz?

O recurso **Deep Research** do Gemini Web executa pesquisas complexas de múltiplos passos na web, gerando relatórios ricos e detalhados. No entanto, ele não possui uma API oficial direta para essa funcionalidade específica de navegação web iterativa com aprovação de plano.

Este projeto resolve esse problema através de uma arquitetura híbrida inteligente:

1. **Zero Bloqueios Anti-Bot:** Utiliza uma **Extensão Chrome (Manifest V3)** rodando no próprio navegador com a sessão de usuário já autenticada do Google. Não utiliza Playwright, Puppeteer ou automações externas que disparam telas de login, CAPTCHA ou proteções de detecção de bots.
2. **Fila Local REST:** Um backend em **FastAPI** gerencia uma fila persistente em SQLite (`tarefas.db`), permitindo que qualquer aplicação ou script submeta prompts de pesquisa e consuma os relatórios prontos de forma assíncrona.
3. **Ciclo 100% Autônomo:**
   - Detecta novas tarefas na fila local a cada 30 segundos via `chrome.alarms`.
   - Abre uma aba do Gemini Web em background (`https://gemini.google.com/app`).
   - Verifica autenticação e seleciona automaticamente a ferramenta **Deep Research**.
   - Digita e submete o prompt com eventos nativos de digitação.
   - Detecta o card do plano de pesquisa intermediário gerado pela IA e clica automaticamente no botão de confirmação/início.
   - Monitora o processamento (que pode levar de 5 a 20 minutos) de forma resiliente.
   - Extrai o relatório completo renderizado, converte o HTML para Markdown limpo (via Turndown) e coleta todas as fontes citadas (título, URL e domínio).
   - Envia o relatório de volta para o backend local e fecha a aba.

---

## 🏗️ Arquitetura

```mermaid
flowchart LR
    A[Sua Aplicação / Script] -->|POST /tarefas| B(Backend FastAPI :5000)
    B -->|Persiste| C[(SQLite tarefas.db)]
    
    subgraph Chrome Browser
        D[Service Worker MV3] -->|GET /proxima-tarefa| B
        D -->|Abre aba| E[Aba gemini.google.com]
        E -->|Content Script| F[Automação DOM]
        F -->|1. Ativa Deep Research| E
        F -->|2. Injeta Prompt| E
        F -->|3. Auto-aprova Plano| E
        F -->|4. Monitora & Converte p/ MD| E
        F -->|5. Extrai Fontes & Envia| D
    end
    
    D -->|POST /concluir-tarefa| B
    A -->|GET /tarefas/:id| B
```

---

## 📋 Pré-requisitos

- **Google Chrome** (versão 120 ou superior).
- Conta Google autenticada em [gemini.google.com](https://gemini.google.com) (com acesso ao recurso Deep Research / Gemini Advanced).
- **Python 3.10+** instalado no sistema.
- **PM2** (opcional, recomendado para manter o backend rodando em background e reiniciar automaticamente no boot).

---

## 🚀 Instalação e Configuração

### 1. Configurar o Backend Local (FastAPI)

Clone o repositório e navegue até a pasta raiz:

```bash
cd extensao_gemini
```

Crie e ative um ambiente virtual:

```bash
# Linux/macOS
python3 -m venv .venv
source .venv/bin/activate

# Windows
python -m venv .venv
.venv\Scripts\activate
```

Instale as dependências:

```bash
pip install -r backend/requirements.txt
```

#### Subir em background com PM2 (recomendado)

O arquivo [`ecosystem.config.cjs`](ecosystem.config.cjs) na raiz do projeto gerencia `backend/run.py` sob o nome **`extensao-gemini-backend`**:

```bash
# 1. Subir o backend via PM2
pm2 start ecosystem.config.cjs

# 2. Salvar a lista de processos para restaurar automaticamente no boot
pm2 save
```

> **Persistência no boot:** se o serviço de inicialização do PM2 ainda não estiver configurado na máquina, execute `pm2 startup` e siga o comando exibido antes de rodar `pm2 save`.

**O que `ecosystem.config.cjs` configura automaticamente:**
- **Interpretador Python:** detecta automaticamente a virtualenv na ordem `venv/bin/python` → `.venv/bin/python` → `backend/.venv/bin/python` (com fallback para `python3`).
- **Ciclo de vida:** modo `fork`, `instances: 1`, `autorestart: true` e `kill_timeout: 5000`.
- **Logs em tempo real:** executa Python sem buffer (`-u` e `PYTHONUNBUFFERED=1`).
- **Shutdown/restart graciosos:** define `RELOAD=false` para desativar o subprocesso de auto-reload do Uvicorn sob o PM2.

**Verificação e comandos úteis:**

```bash
# Status dos processos
pm2 status

# Verificar saúde da API (esperado: {"status":"ok"})
curl http://127.0.0.1:5000/health

# Acompanhar logs em tempo real
pm2 logs extensao-gemini-backend

# Reiniciar, parar ou remover o processo do PM2
pm2 restart extensao-gemini-backend
pm2 stop extensao-gemini-backend
pm2 delete extensao-gemini-backend
```

#### Subir manualmente (desenvolvimento com auto-reload)

```bash
python backend/run.py
```

Na execução manual, `RELOAD` fica ativo (`true`) por padrão.

O servidor iniciará em `http://127.0.0.1:5000`. A documentação interativa Swagger estará disponível em:
👉 **`http://127.0.0.1:5000/docs`**

---

### 2. Carregar a Extensão no Google Chrome

1. Abra o Google Chrome e navegue até: `chrome://extensions/`
2. No canto superior direito, ative a chave **"Modo do desenvolvedor"** (*Developer mode*).
3. Clique no botão **"Carregar sem compactação"** (*Load unpacked*).
4. Selecione a pasta **`extension`** localizada na raiz deste projeto.
5. Verifique se a extensão **"Gemini Web Deep Research Bridge"** aparece listada e ativada.
6. Certifique-se de estar conectado à sua conta no [gemini.google.com](https://gemini.google.com) no mesmo perfil do Chrome.

---

## 💻 Como Usar

### 1. Criar uma Nova Tarefa de Pesquisa

Você pode criar uma tarefa enviando uma requisição HTTP `POST /tarefas`:

#### Usando `curl`:

```bash
curl -X POST "http://127.0.0.1:5000/tarefas" \
     -H "Content-Type: application/json" \
     -d '{
       "prompt": "Faça uma pesquisa detalhada sobre o estado da arte de baterias de estado sólido em 2026, destacando principais fabricantes, densidade energética e previsão de lançamento comercial."
     }'
```

**Resposta esperada (HTTP 201):**

```json
{
  "id": "e4b1c7a2-9e8d-4f1a-b32c-7d9a1f2e5b8c",
  "prompt": "Faça uma pesquisa detalhada...",
  "status": "pendente",
  "criado_em": "2026-11-20T14:00:00.000000",
  "atualizado_em": "2026-11-20T14:00:00.000000",
  "markdown_relatorio": null,
  "fontes": null,
  "erro": null,
  "codigo_erro": null
}
```

---

### 2. Execução Automática

Assim que a tarefa for enfileirada:
1. O Service Worker da extensão consultará a API na próxima rodada de polling (a cada ~30s).
2. O status da tarefa mudará para `"em_progresso"`.
3. Uma aba do Gemini será aberta automaticamente.
4. A extensão ativará a ferramenta Deep Research, enviará o prompt e aprovará o plano de pesquisa.
5. A extensão aguardará a conclusão da geração (acompanhe o progresso no console do DevTools da aba ou do Service Worker se desejar).
6. Ao finalizar, o relatório é salvo e a aba é fechada automaticamente.

---

### 3. Consultar o Status e Obter o Relatório Final

Faça uma requisição `GET /tarefas/{id}`:

```bash
curl "http://127.0.0.1:5000/tarefas/e4b1c7a2-9e8d-4f1a-b32c-7d9a1f2e5b8c"
```

**Resposta com a pesquisa concluída (HTTP 200):**

```json
{
  "id": "e4b1c7a2-9e8d-4f1a-b32c-7d9a1f2e5b8c",
  "prompt": "Faça uma pesquisa detalhada sobre o estado da arte de baterias de estado sólido...",
  "status": "concluida",
  "criado_em": "2026-11-20T14:00:00.000000",
  "atualizado_em": "2026-11-20T14:08:32.000000",
  "markdown_relatorio": "# Estado da Arte: Baterias de Estado Sólido em 2026\n\n## 1. Introdução\n...",
  "fontes": [
    {
      "titulo": "Solid State Battery Commercialization Roadmap",
      "url": "https://example.com/report-2026",
      "dominio": "example.com"
    }
  ],
  "erro": null,
  "codigo_erro": null
}
```

---

### 4. Exemplo em Python (Polling Completo)

```python
import time
import requests

API_URL = "http://127.0.0.1:5000"

# 1. Enviar a tarefa
prompt = "Análise comparativa das arquiteturas Transformer vs Mamba para processamento de sequências longas."
res = requests.post(f"{API_URL}/tarefas", json={"prompt": prompt})
tarefa_id = res.json()["id"]
print(f"Tarefa enfileirada: {tarefa_id}")

# 2. Aguardar a extensão processar
while True:
    status_res = requests.get(f"{API_URL}/tarefas/{tarefa_id}").json()
    status = status_res["status"]
    print(f"Status atual: {status}")

    if status == "concluida":
        print("\n=== RELATÓRIO OBTIDO COM SUCESSO ===\n")
        print(status_res["markdown_relatorio"])
        print("\n=== FONTES CITADAS ===")
        for f in status_res.get("fontes", []):
            print(f"- [{f['titulo']}]({f['url']})")
        break
    elif status == "falha":
        print(f"Falha na tarefa: {status_res['codigo_erro']} - {status_res['erro']}")
        break

    time.sleep(15)
```

---

## 📁 Estrutura do Projeto

```text
extensao_gemini/
├── backend/
│   ├── app/
│   │   ├── config.py         # Configurações de host, porta e caminho do DB SQLite
│   │   ├── database.py       # Inicialização assíncrona do banco SQLite
│   │   ├── main.py           # Endpoints FastAPI e configurações CORS
│   │   ├── models.py         # Modelos Pydantic de entrada e saída
│   │   └── services.py       # Lógica de transição de estados e queries SQL
│   ├── requirements.txt      # Dependências Python
│   ├── run.py                # Ponto de entrada do servidor ASGI Uvicorn
│   └── tests/                # Testes automatizados com pytest
├── extension/
│   ├── background/
│   │   ├── api.js            # Cliente HTTP para comunicação com localhost:5000
│   │   ├── background.js     # Service Worker principal e ciclo de vida
│   │   ├── config.js         # Configurações da extensão (URLs, intervalos)
│   │   ├── state.js          # Gerenciamento de estado em memória do SW
│   │   └── tabManager.js     # Gerenciamento de abertura/fechamento de abas
│   ├── content/
│   │   ├── authDetector.js   # Verificação de sessão logada no Gemini Web
│   │   ├── content.js        # Orquestrador da injeção de script na página
│   │   ├── markdownConverter.js # Conversor HTML -> Markdown via Turndown
│   │   ├── planApprover.js   # Detecção e clique no card de aprovação do plano
│   │   ├── promptInjector.js # Injeção de texto e clique no botão de envio
│   │   ├── researchMonitor.js# Observador DOM para monitorar progresso da pesquisa
│   │   ├── sourceExtractor.js# Extração de fontes, links e referências
│   │   ├── toolSelector.js   # Seleção automática da ferramenta Deep Research
│   │   └── vendor/           # Biblioteca Turndown embarcada
│   └── manifest.json         # Manifesto MV3 da extensão Chrome
├── ecosystem.config.cjs      # Configuração PM2 do serviço extensao-gemini-backend
├── ports.json                # Fonte única de configuração de host/porta do backend
└── README.md
```

---

## 🧪 Executando os Testes

Para executar os testes de integração e validação da API do backend:

```bash
pytest backend/tests/ -v
```

---

## ⚙️ Configurações Customizáveis

### Backend (`backend/app/config.py` ou variáveis de ambiente)
- `HOST`: Host de bind do servidor (padrão: `127.0.0.1`).
- `PORT`: Porta do servidor (padrão: `5000`).
- `DATABASE_PATH`: Caminho absoluto ou relativo para o arquivo SQLite (padrão: `tarefas.db`).
- `RELOAD`: Ativa/desativa o auto-reload do Uvicorn (padrão: `true` manualmente; `false` via `ecosystem.config.cjs` no PM2).

### Extensão (`extension/background/config.js`)
- `API_BASE_URL`: Endereço base da API local (padrão: `http://127.0.0.1:5000`).
- `POLL_INTERVAL_MINUTES`: Intervalo de verificação de novas tarefas (padrão: `0.5` min / 30s).
- `HTTP_TIMEOUT_MS`: Timeout de requisições HTTP da extensão (padrão: `5000` ms).
- `GEMINI_URL`: URL base do chat do Gemini (padrão: `https://gemini.google.com/app`).

---

## 🔒 Segurança e Privacidade

- **Localhost Only:** Toda a comunicação entre a extensão e o backend ocorre estritamente dentro da sua própria máquina (`localhost`), sem envio de credenciais ou dados a servidores de terceiros.
- **Sessão Segura:** A extensão não armazena nem manipula suas credenciais ou senhas do Google; ela apenas atua dentro da sessão de navegação já autenticada do seu perfil no Chrome.
