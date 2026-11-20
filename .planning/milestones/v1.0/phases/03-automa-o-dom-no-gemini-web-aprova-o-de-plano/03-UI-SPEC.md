# Phase 3 — UI Design Contract (DOM Automation Scope)

**Phase:** 3 — Automação DOM no Gemini Web & Aprovação de Plano  
**Contract Type:** Third-Party DOM Automation (No user-facing UI created)  
**Date:** 2026-11-20  

---

## 1. Scope Fence & Interface Boundaries
- **No Custom User UI**: Esta fase não desenvolve componentes visuais, popups ou telas de usuário para a extensão (qualquer popup ou painel foi explicitamente adiado para o v2 no requisito `UI-01`).
- **Target Interface**: O escopo da fase consiste estritamente na automação programática e headless sobre o DOM de terceiros da página `https://gemini.google.com/app`.

---

## 2. DOM Selectors & Interaction Specifications

### A. Detecção de Autenticação (`authDetector.js`)
- **Login Indicators**:
  - URL contendo `accounts.google.com`
  - Botão de login: `a[href*="accounts.google.com"]`, `button[aria-label*="Sign in" i]`, `button[aria-label*="Fazer login" i]`
- **Authenticated Indicators**:
  - Área de prompt: `rich-textarea`, `div[contenteditable="true"]`, `textarea`
  - Avatar do perfil: `img[alt*="Profile" i]`, `img[alt*="Perfil" i]`, `button[aria-label*="Google Account" i]`

### B. Seletor do Deep Research (`toolSelector.js`)
- **Target Keywords**: `["deep research", "pesquisa aprofundada", "pesquisa detalhada"]`
- **Candidate Selectors**:
  - Botões de ferramentas na barra de prompt: `button[aria-label*="research" i]`, `button[aria-label*="pesquisa" i]`
  - Menus e chips de expansão: `[role="menuitem"]`, `mat-chip`, `.tool-pill`

### C. Injeção e Submissão (`promptInjector.js`)
- **Input Target**: `rich-textarea div[contenteditable="true"]` ou `textarea`
- **Dispatch**: Foco (`.focus()`), inserção (`document.execCommand('insertText')`), eventos `InputEvent` e `change`
- **Send Button**: `button[aria-label*="Send" i]`, `button[aria-label*="Enviar" i]`, `button.send-button`

### D. Aprovação de Plano (`planApprover.js`)
- **Approve Button Keywords**: `["start research", "iniciar pesquisa", "confirmar", "approve plan"]`
- **Observer Target**: Contêiner de mensagens do chat (`main`, `[role="main"]`, `chat-window`, ou `document.body`)
- **Action**: Clique imediato no botão correspondente com notificação ao Service Worker.
