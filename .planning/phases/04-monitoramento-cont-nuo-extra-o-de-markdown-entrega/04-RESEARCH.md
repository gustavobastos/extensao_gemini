# Phase 4: Monitoramento Contínuo, Extração de Markdown & Entrega - Research

**Researched:** 2026-11-20  
**Domain:** Chrome Extension MV3 / Asynchronous DOM Monitoring / HTML to Markdown Conversion / Citation Extraction / REST Delivery & Tab Cleanup  
**Confidence:** HIGH  

<user_constraints>
## User Constraints
No user constraints - all decisions at the agent's discretion.
</user_constraints>

<architectural_responsibility_map>
## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Monitoramento Assíncrono (5-20 min) | `content/researchMonitor.js` | Service Worker (`background.js`) | Observa reativamente o estado do DOM (stop button, streaming, mutações) e envia heartbeats ao Service Worker |
| Extração de Conteúdo HTML & Turndown | `content/markdownConverter.js` | `content/vendor/turndown.js` | Isola o container de resposta gerado pelo Gemini e converte para Markdown GFM limpo e padronizado |
| Extração Estruturada de Fontes | `content/sourceExtractor.js` | `content/markdownConverter.js` | Mapeia citações inline, rodapé de fontes e links externos sanitizados (`http(s)`) deduplicados |
| Orquestração do Content Script | `content/content.js` | Chrome Runtime Messaging | Liga a aprovação do plano (Fase 3) ao monitoramento, extração e envio da conclusão |
| Entrega ao Backend & Fechamento de Aba | `background/background.js` | `background/api.js` & `tabManager.js` | Recebe `TASK_COMPLETED`, despacha `POST /concluir-tarefa`, fecha a aba do Gemini e reseta o estado |

</architectural_responsibility_map>

<research_summary>
## Summary

A Phase 4 completa o ciclo de execução da pesquisa iniciada na Phase 3. Ela é responsável por:
1. **Monitoramento Contínuo e Não-Bloqueante (DOM-05)**: Pesquisas Deep Research podem durar entre 5 e 20 minutos. Durante esse período, o Gemini Web realiza buscas iterativas na web, lê documentos e gera o relatório final. O content script deve monitorar a transição de estado da interface sem congelar o navegador e sem sofrer terminação prematura, detectando de forma confiável o momento exato em que a resposta final é concluída (desaparecimento do botão "Interromper/Stop", reativação do botão de envio e estabilização de mutações no DOM).
2. **Conversão de HTML para Markdown Limpo (DOM-06)**: Utilizando a biblioteca **Turndown** (empacotada como módulo ES sem dependências de compilação externa), o content script extrai o container do relatório (`model-response`), remove artefatos de UI do Gemini (botões de feedback, cópia, ações de barra de ferramentas) e gera Markdown limpo com títulos ATX (`#`), listas, blocos de código e formatação estruturada.
3. **Extração de Citações e Fontes (DOM-07)**: O relatório do Deep Research contém citações inline e uma seção dedicada de fontes consultadas. O extrator localiza todos os links de fontes externas, sanitiza URLs (garantindo apenas `http://` e `https://`), extrai títulos informativos e deduplica os itens no schema `Fonte` (`{ titulo: string, url: string }`).
4. **Entrega e Limpeza de Recursos**: Ao concluir a extração, o content script notifica o Service Worker (`TASK_COMPLETED`), que invoca o endpoint `POST /concluir-tarefa` do backend FastAPI local, encerra a aba do Gemini via `chrome.tabs.remove` e limpa o estado ativo, habilitando o ciclo de polling para a próxima tarefa.

</research_summary>

<standard_stack>
## Standard Stack

### Core
| Library / Technology | Version | Purpose | Why Standard |
|----------------------|---------|---------|--------------|
| Manifest V3 Content Script | MV3 | Execução dentro da aba do Gemini | Mantém execução contínua durante a pesquisa ativa |
| Turndown | 7.2+ (Vendored ES) | Conversão HTML para Markdown | Padrão da indústria para conversão semântica de DOM para Markdown |
| DOM MutationObserver & Debounce | Web Standard | Detecção precisa de fim de streaming | Detecta término de renderização sem polling ruidoso |
| Chrome Runtime Messaging | MV3 | Comunicação Content Script ↔ Service Worker | Despacha heartbeats e conclusão para o processo background |

### Testing
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:test` + `node:assert` | Node.js built-in | Testes unitários rápidos (< 1s) | Validação de parsing de Markdown, extração de fontes e monitoramento |
| Mock DOM Harness | In-memory | Simulação de relatórios e mutações | Testes automatizados reproduzíveis sem abrir navegador |

</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Component Layout
```
extension/
├── manifest.json
├── background/
│   ├── background.js          # Trata TASK_COMPLETED, fecha aba, limpa estado
│   └── api.js                 # Ajuste no payload de completeTask (id, markdown_relatorio, fontes)
├── content/
│   ├── content.js             # Integra monitoramento, conversão e conclusão
│   ├── researchMonitor.js     # Observador de progresso, streaming e conclusão
│   ├── markdownConverter.js   # Conversão de DOM HTML para Markdown limpo via Turndown
│   ├── sourceExtractor.js     # Varredura e deduplicação de citações/fontes
│   └── vendor/
│       └── turndown.js        # Módulo Turndown vendored (ES module)
└── tests/
    ├── research_monitor.test.js
    ├── markdown_converter.test.js
    ├── source_extractor.test.js
    └── content_delivery.test.js
```

### Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    participant DOM as Gemini Web DOM
    participant CS as Content Script (content.js)
    participant SW as Service Worker (background.js)
    participant API as FastAPI Backend

    Note over CS,DOM: Plano aprovado (Phase 3 concluída)
    CS->>DOM: researchMonitor.watchCompletion()
    loop Durante geração da pesquisa (5-20 min)
        DOM-->>CS: Mutações DOM (pesquisa na web, escrita de seções)
        CS->>SW: sendMessage({ type: "HEARTBEAT", taskId })
    end
    Note over DOM: Botão Stop desaparece / Mutações estabilizam
    DOM-->>CS: Detecção de conclusão confirmada
    CS->>DOM: Localiza elemento do relatório final
    CS->>CS: sourceExtractor.extractSources(reportEl)
    CS->>CS: markdownConverter.convertToMarkdown(reportEl)
    CS->>SW: sendMessage({ type: "TASK_COMPLETED", taskId, markdown, fontes })
    SW->>API: POST /concluir-tarefa { id, markdown_relatorio, fontes }
    API-->>SW: 200 OK
    SW->>SW: closeGeminiTab(tabId)
    SW->>SW: clearActiveTaskState()
    SW-->>CS: { success: true }
```

</architecture_patterns>

<validation_architecture>
## Validation Architecture

### Verification Strategy
- **Unit Testing**:
  - `research_monitor.test.js`: Testa detecção imediata de conclusão, detecção reativa via `MutationObserver`, detecção de desaparecimento do botão Stop, timeout defensivo e emissão de heartbeats.
  - `markdown_converter.test.js`: Testa conversão de títulos H1-H6, parágrafos, listas com marcadores/números, tabelas HTML, blocos de código com linguagem e remoção de elementos de UI do Gemini (botões, toolbars, chips de ação).
  - `source_extractor.test.js`: Testa extração de links externos, descarte de links internos (`javascript:`, `#`, google ui), extração de títulos e deduplicação por URL.
  - `content_delivery.test.js`: Integração fim-a-fim do fluxo de conclusão com o Service Worker mockado, chamada para `/concluir-tarefa` e fechamento de aba.
- **Commands**:
  - `node --test extension/tests/*.test.js`
  - `pytest backend/tests/`

</validation_architecture>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Anti-Pattern to Avoid | Standard Solution |
|---------|-----------------------|-------------------|
| Conversão HTML → Markdown | Regex de substituição de tags `<p>`, `<h1>`, `<b>` | Biblioteca `Turndown` com regras customizadas para elementos GFM |
| Fim de geração | `setTimeout` fixo de 10 minutos | `MutationObserver` monitorando remoção do botão de parada (`stop-button` / `Stop response`) e estabilização de nós |
| Extração de links | Regex sobre o HTML bruto | `container.querySelectorAll('a[href]')` com validação de `URL.protocol` |
| Esquema de conclusão | Enviar `task_id` na API | Seguir estritamente `backend/app/models.py:ConcluirTarefaRequest` que exige `id` |

</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### 1. Desconexão prematura do Service Worker no MV3
- **Sintoma:** O Service Worker entra em inatividade durante a espera de 15 minutos e perde o estado da tarefa.
- **Prevenção:** O Content Script emite heartbeats periódicos (a cada 20-30s) enquanto aguarda o término da pesquisa; o estado persiste em `chrome.storage.local`.

### 2. Inclusão de lixo de interface do Gemini no Markdown
- **Sintoma:** Botões de "Copiar texto", "Compartilhar", "Exportar para Docs" ou chips de feedback são convertidos em texto indesejado no relatório.
- **Prevenção:** Limpar e clonar o elemento DOM antes da conversão, removendo elementos de ação (`button`, `mat-icon`, `.action-bar`, `[role="toolbar"]`).

### 3. URLs relativas ou links de ancoragem incluídos como fontes
- **Sintoma:** O backend recebe links como `#section-1` ou links internos da interface web.
- **Prevenção:** Validar se a URL inicia com `http://` ou `https://` e não pertence aos domínios internos de controle da interface.

</common_pitfalls>
