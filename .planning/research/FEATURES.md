# Feature Research

**Domain:** Bridge Autônoma Gemini Deep Research
**Researched:** 2026-11-20
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Polling Periódico no Backend | Busca novas tarefas sem intervenção | LOW | Feito via `chrome.alarms` no Service Worker |
| Abertura e Gerenciamento de Abas | Disparar a pesquisa no navegador | MEDIUM | Abrir `https://gemini.google.com/app`, associar tabId à tarefa |
| Injeção e Input no DOM do Gemini | Digitar o prompt de forma compatível | MEDIUM | Disparar eventos de input simulando digitação real |
| Seleção do Modo Deep Research | Garantir que o modo aprofundado seja acionado | MEDIUM | Localizar o botão de ferramentas e selecionar Deep Research |
| Aprovação Automática do Plano | O Deep Research cria um plano que exige clique para iniciar | MEDIUM | Detectar card do plano e clicar no botão "Iniciar pesquisa" |
| Monitoramento de Conclusão | Pesquisas demoram de 5 a 20 min | MEDIUM | MutationObserver e polling de estado no DOM |
| Extração de Markdown e Fontes | Devolver relatório estruturado e referências | MEDIUM | Parsing de citações, links e conversão limpa do corpo da resposta |
| Envio do Relatório para o Backend | Salvar o resultado na fila local | LOW | Envio via `fetch` para `POST /concluir-tarefa` |

### Differentiators (Competitive Advantage)

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Resiliência a Hibernação do Service Worker | MV3 suspende workers; a aba acorda o worker no término | MEDIUM | `chrome.runtime.sendMessage` acorda o Service Worker imediatamente |
| Seletor Resiliente Multicamada | UI do Gemini muda com frequência | HIGH | Estratégia de busca por texto, `aria-label` e seletores fallback |
| Limpeza Automática de Abas | Não acumular centenas de abas abertas | LOW | Fechar a aba via `chrome.tabs.remove` após confirmação do backend |
| Detecção de Sessão Expirada | Avisar o backend se o Google pedir login | LOW | Identifica redirecionamento para `accounts.google.com` |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Automação por WebDriver externo | Mais comum em scripts | Bloqueado instantaneamente pela proteção anti-bot do Google | Extensão Chrome usando sessão autenticada |
| Manter aba ativa em foco forçado | Suposição de que precisa de foco | Incomoda o usuário enquanto usa a máquina | Rodar em background com janela minimizada ou aba não ativa |
| Polling HTTP a cada 1 segundo | Desejo de "tempo real" | Sobrecarga desnecessária e consumo de CPU/bateria | Polling a cada 15-30s via `chrome.alarms` |

## MVP Definition

### Launch With (v1)

- [ ] Backend FastAPI com fila SQLite (criar tarefa, buscar próxima, concluir, falhar)
- [ ] Extensão MV3 com Service Worker e polling periódico configurável
- [ ] Content script com seleção de Deep Research, preenchimento de prompt e envio
- [ ] Aprovação automática do plano de pesquisa intermediário
- [ ] Monitor de conclusão e conversão do resultado em Markdown + extração de fontes
- [ ] Tratamento de erros básicos (timeout, login ausente, falha de DOM)

### Add After Validation (v1.x)

- [ ] Painel popup simples na extensão mostrando status do polling e última tarefa
- [ ] Fila de prioridade e suporte a cancelamento de tarefas

---
*Feature research for: Gemini Web Deep Research Bridge*
*Researched: 2026-11-20*
