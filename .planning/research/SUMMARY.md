# Project Research Summary

**Project:** Gemini Web Deep Research Bridge
**Domain:** Chrome Extension (Manifest V3) + Local Python Backend + Web DOM Automation
**Researched:** 2026-11-20
**Confidence:** HIGH

## Executive Summary

Este projeto implementa uma ponte autônoma e desacoplada entre uma fila de tarefas local e o serviço **Deep Research** na interface web do Google Gemini (`gemini.google.com`). A arquitetura foi concebida para contornar totalmente as proteções anti-bot e anti-WebDriver do Google sem depender de ferramentas frágeis de automação de coordenadas de tela.

Utilizamos uma **Extensão Google Chrome em Manifest V3** operando no contexto da sessão autenticada natural do usuário. O Service Worker (`background.js`) monitora periodicamente o backend local FastAPI via `chrome.alarms` em busca de novas tarefas. Ao receber um item, abre uma aba do Gemini, onde o `content.js` automatiza a seleção do modo Deep Research, envio do prompt, aprovação automática do plano de pesquisa intermediário gerado pela UI e o monitoramento resiliente de conclusão (que pode levar até 20 minutos). Ao término, o relatório é extraído em Markdown limpo com metadados e fontes e entregue ao backend via REST, fechando a aba com segurança.

Os principais riscos mapeados (hibernação do Service Worker no MV3, seletores DOM ofuscados e perda de citações/fontes) contam com mitigações concretas: uso de eventos de mensagem iniciados pela aba para acordar o Service Worker, seletores resilientes baseados em acessibilidade (`aria-label`, texto) e pré-processamento de badges de citação antes da conversão para Markdown.

## Key Findings

### Recommended Stack

- **Extensão Chrome**: Manifest V3, Vanilla JavaScript moderno, Turndown.js para conversão DOM -> Markdown.
- **Backend Local**: Python 3.11+, FastAPI, Uvicorn, SQLite3 (armazenamento local sem dependências externas).
- **Testes & Qualidade**: pytest, pytest-asyncio, Chrome Extensions Developer Mode para carregamento descompactado.

### Expected Features

**Must have (table stakes):**
- Polling HTTP com `chrome.alarms` no Service Worker.
- Abertura e controle de abas do Gemini Web em background.
- Ativação do modo Deep Research e envio do prompt via simulação de eventos reais de input.
- Detecção e clique automático no botão de início do plano de pesquisa.
- Monitoramento de conclusão assíncrona (5-20 min) sem travar a extensão.
- Extração de Markdown com metadados (título, fontes citadas, timestamp, task_id).
- API REST local para enfileiramento (`POST /tarefas`), consulta (`GET /tarefas/{id}`), polling (`GET /proxima-tarefa`) e conclusão/falha.

**Should have (competitive / robustez):**
- Notificação de erro explícita caso a sessão Google expire (`AUTH_REQUIRED`).
- Fechamento automático e seguro da aba após término.
- Fallback em cascata para seletores do Gemini.

### Architecture Approach

- **Backend FastAPI**: Gerencia o ciclo de vida das tarefas no SQLite (`pendente` -> `em_progresso` -> `concluida` / `falha`).
- **Service Worker (`background.js`)**: Ponte de rede e gerenciador de abas Chrome.
- **Content Script (`content.js`)**: Executa na página do Gemini, controla o DOM com `MutationObserver` e comunica o término acordando o Service Worker.

### Critical Pitfalls & Mitigações

1. **Suspensão do Service Worker MV3**: O `content.js` roda na aba sem suspensão e dispara `chrome.runtime.sendMessage()` no final da pesquisa, acordando o Service Worker na hora certa.
2. **Framework reativo do Gemini**: Uso de `document.execCommand('insertText')` e dispatch de `InputEvent` para compatibilidade total com o input.
3. **Seletores CSS variáveis**: Busca por texto visível e atributos `aria-label`/semânticos em vez de classes CSS ofuscadas.
4. **Citações dinâmicas**: Varredura explícita de componentes de citação e compilação das URLs no Markdown de saída.

## Implications for Roadmap

Com base na pesquisa e na dependência entre componentes, a estrutura recomendada de fases é:

### Phase 1: Servidor Local & Fila de Tarefas (FastAPI + SQLite)
**Rationale:** Estabelece o contrato de API, persistência das tarefas e relatórios antes de conectar o navegador.
**Delivers:** Backend FastAPI completo, rotas REST, banco SQLite e suíte de testes unitários.

### Phase 2: Fundação da Extensão Chrome MV3 & Comunicação com Localhost
**Rationale:** Valida o ciclo de vida do Manifest V3, permissões de rede com `localhost`, `chrome.alarms` e controle de abas.
**Delivers:** Extensão instalável com `manifest.json`, Service Worker funcional e comunicação bidirecional com a API.

### Phase 3: Automação do DOM do Gemini Web (Deep Research, Prompt & Plano)
**Rationale:** Núcleo de injeção no Gemini: acionar o Deep Research, preencher o prompt e aprovar automaticamente o plano gerado.
**Delivers:** `content.js` com injeção resiliente de texto, ativação da ferramenta e auto-confirmação do plano.

### Phase 4: Monitoramento Assíncrono, Extração de Markdown & Encerramento
**Rationale:** Fechar o ciclo completo de ponta a ponta: suportar pesquisas longas, extrair Markdown com fontes e reportar ao backend com fechamento da aba.
**Delivers:** MutationObserver de conclusão, conversão para Markdown com Turndown, extração de fontes e entrega ao backend.

### Phase 5: Resiliência, Tratamento de Exceções & Validação End-to-End
**Rationale:** Garantir que o sistema funcione 100% autônomo sem intervenção em cenários reais adversos (sessão expirada, timeout, reinício de servidor).
**Delivers:** Tratamento de erros, detecção de auth, timeouts e testes de validação do fluxo completo.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | FastAPI e MV3 são padrões maduros da indústria |
| Features | HIGH | Escopo bem delimitado e 100% focado no objetivo |
| Architecture | HIGH | Desacoplamento claro entre backend e extensão |
| Pitfalls | HIGH | Armadilhas clássicas de MV3 e DOM reativo já mapeadas |

**Overall confidence:** HIGH

---
*Research completed: 2026-11-20*
*Ready for roadmap: yes*
