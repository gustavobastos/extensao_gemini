# Phase 4 — UI Design Contract (DOM Automation Scope)

**Phase:** 4 — Monitoramento Contínuo, Extração de Markdown & Entrega  
**Contract Type:** Third-Party DOM Automation & Data Extraction (No user-facing UI created)  
**Date:** 2026-11-20  

---

## 1. Scope Fence & Interface Boundaries
- **No Custom User UI**: Esta fase não desenvolve componentes visuais, popups ou telas de usuário para a extensão (qualquer popup ou painel foi explicitamente adiado para o v2 no requisito `UI-01`).
- **Target Interface**: O escopo da fase consiste estritamente na observação programática de progresso/conclusão e na extração semântica de dados sobre o DOM de terceiros da página `https://gemini.google.com/app`.

---

## 2. DOM Selectors & Extraction Specifications

### A. Monitoramento Contínuo e Término de Geração (`researchMonitor.js`)
- **In-Progress Indicators**:
  - Botão de parada ativo: `button[aria-label*="Stop" i]`, `button[aria-label*="Interromper" i]`, `button[aria-label*="Parar" i]`
  - Indicadores de atividade: `[data-is-generating="true"]`, `.thinking-indicator`, `mat-progress-spinner`, `mat-progress-bar`, `.loading`
- **Completion Conditions (All must be satisfied)**:
  - Ausência de botão de parada (`Stop` / `Interromper`)
  - Presença ou reabilitação do botão de envio: `button[aria-label*="Send" i]:not([disabled])` ou `button[aria-label*="Enviar" i]:not([disabled])`
  - Estabilização do DOM: ausência de novas mutações na área de resposta por intervalo de debounce defensivo (ex: 3 a 5 segundos)
- **Failure / Abort Indicators**:
  - Detecção de mensagens de erro no chat: `.error-message`, `[data-test-id*="error"]`, mensagens com strings "Something went wrong" / "Erro ao processar pesquisa".

### B. Isolamento e Conversão de Relatório HTML (`markdownConverter.js`)
- **Report Container Targets**:
  - Seletores de resposta do modelo: `model-response:last-of-type`, `.model-response-text:last-of-type`, `.response-container-content`, `div.markdown:last-of-type`
- **UI Elements to Strip (Sanitização pré-Turndown)**:
  - Elementos de feedback e ações: `button`, `[role="toolbar"]`, `.action-bar`, `.response-actions`, `[aria-label*="Copy" i]`, `[aria-label*="thumbs" i]`, `[aria-label*="share" i]`, `mat-icon`
- **Turndown Rules**:
  - Heading style: `atx` (`#`, `##`, `###`)
  - Code block style: `fenced` (```` ``` ````)
  - Bullet list marker: `-`

### C. Extração de Citações e Fontes (`sourceExtractor.js`)
- **Candidate Selectors**:
  - Links externos: `a[href^="http"]` dentro do container da resposta
  - Chips e referências: `a.source-chip`, `a.citation`, `[data-source-url]`
- **Sanitization & Filtering**:
  - Rejeitar URLs não-HTTP/HTTPS (`javascript:`, `mailto:`, links de âncora `#`)
  - Rejeitar URLs internas de controle do Gemini/Google (`gemini.google.com`, `accounts.google.com`)
  - Extrair `titulo` a partir de `innerText`, atributo `title` ou `aria-label` (fallback: hostname da URL)
  - Deduplicar por URL canônica
