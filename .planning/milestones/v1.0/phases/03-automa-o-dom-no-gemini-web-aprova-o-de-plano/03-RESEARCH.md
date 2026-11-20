# Phase 3: Automação DOM no Gemini Web & Aprovação de Plano - Research

**Researched:** 2026-11-20  
**Domain:** Chrome Extension Content Scripts / Gemini Web DOM / Synthetic Input Events / MutationObserver & Plan Approval  
**Confidence:** HIGH  

<user_constraints>
## User Constraints
No user constraints - all decisions at the agent's discretion.
</user_constraints>

<architectural_responsibility_map>
## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Injeção do Content Script | Chrome Extension MV3 | `manifest.json` | Garante execução automática do `content.js` em páginas `https://gemini.google.com/*` com `run_at: "document_idle"` |
| Validação de Sessão / Auth | `content.js` | Service Worker | Inspeciona o DOM para detectar presença de caixa de prompt vs tela de login / redirecionamento Google |
| Ativação do Deep Research | `content.js` (DOM Handler) | UI Selectors Map | Aciona o botão de ferramentas e ativa a opção "Deep Research" usando seletores resilientes e heurística multilíngue |
| Injeção do Prompt Sintético | `content.js` (Input Synthesizer) | Browser Events API | Simula digitação nativa (`document.execCommand('insertText')` + `InputEvent`) para sincronizar o estado do framework do Gemini |
| Detecção e Aprovação de Plano | `content.js` (MutationObserver) | Service Worker (State) | Observa o DOM aguardando o card de planejamento e aciona o clique no botão "Start research / Iniciar pesquisa" autonomamente |

</architectural_responsibility_map>

<research_summary>
## Summary

A Phase 3 implementa a inteligência de interação no DOM do Gemini Web (`gemini.google.com`), permitindo que a extensão opere de maneira 100% autônoma dentro da aba aberta em background pelo Service Worker.

O desafio central desta fase é interagir com a interface web moderna do Gemini (construída sobre frameworks reativos do Google, com web components, `contenteditable="true"` e Shadow DOM parcial) sem disparar bloqueios anti-bot e sem quebrar bindings de estado. Em particular:
1. **Verificação de Sessão**: Se o usuário for redirecionado para `accounts.google.com` ou a página exibir botões de login ("Fazer login" / "Sign in"), a extensão deve detectar a ausência de autenticação e notificar imediatamente o Service Worker (`AUTH_REQUIRED`), abortando a tarefa de forma limpa.
2. **Seleção do Deep Research**: O Gemini disponibiliza a ferramenta "Deep Research" (Pesquisa Aprofundada) através de botões de ferramentas ou menus suspensos na barra de prompt. É necessário um mecanismo resiliente de busca por seletores CSS e atributos `aria-label` com suporte a PT-BR e EN.
3. **Simulação de Digitação**: Atribuir `.value` ou `.innerText` diretamente em elementos `contenteditable` não atualiza o estado interno do framework. O script deve focar o elemento, utilizar `document.execCommand('insertText', false, prompt)` ou despachar `InputEvent` nativo com `bubbles: true` e `inputType: 'insertText'`, e acionar o botão de envio.
4. **Detecção e Aprovação do Plano**: O Deep Research gera um card intermediário contendo os tópicos da pesquisa antes de iniciar a busca aprofundada. Um `MutationObserver` deve monitorar a chegada desse card e disparar o clique de confirmação ("Start research" / "Iniciar pesquisa") imediatamente, garantindo zero intervenção humana.

Para validação automatizada, implementaremos testes unitários com simulação do DOM (via classes mock e JSDOM-like runner nativo do Node.js) cobrindo todos os seletores, manipuladores de eventos e fluxos de estado.
</research_summary>

<standard_stack>
## Standard Stack

### Core
| Library / Technology | Version | Purpose | Why Standard |
|----------------------|---------|---------|--------------|
| Manifest V3 Content Scripts | MV3 | Injeção e isolamento de contexto | Permite manipular o DOM da página web com acesso direto à API `chrome.runtime` e `chrome.storage.local` |
| DOM MutationObserver API | Web Standard | Detecção reativa de elementos dinâmicos | Padrão nativo de alto desempenho do navegador para observar adições de nós (como o card de plano) sem polling ineficiente de DOM |
| Synthetic Events (`InputEvent`, `MouseEvent`) | Web Standard | Emulação nativa de interação humana | Necessário para acionar os listeners reativos do Angular/Lit sem que o framework ignore o valor inserido |
| ES Modules (Vanilla JS) | Modern ES | Modularidade do Content Script | Código leve, sem dependência de bundlers pesados, facilitando testes e manutenção |

### Testing
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:test` + `node:assert` | Node.js 20+ built-in | Testes unitários de automação DOM | Validação de seletores, heurísticas de parsing e máquina de estados do content script |
| Mock DOM Harness | Custom in-memory | Simulação de estruturas HTML do Gemini Web | Permite testar detecção de auth, clique em botões e dispatch de eventos sem abrir navegador real |

</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Component Structure
```
extension/
├── manifest.json              # Adiciona declaração de content_scripts para https://gemini.google.com/*
├── background/
│   ├── background.js          # Escuta mensagens do content script (NOTIFY_PLAN_APPROVED, AUTH_FAILED)
│   └── ...
├── content/
│   ├── content.js             # Ponto de entrada do Content Script (orquestrador de lifecycle)
│   ├── authDetector.js        # Verificação de estado de autenticação do usuário
│   ├── toolSelector.js        # Ativação do modo Deep Research na barra de ferramentas
│   ├── promptInjector.js      # Injeção sintética do prompt e submissão
│   └── planApprover.js        # MutationObserver para detecção e aprovação autônoma do plano
└── tests/
    ├── mocks/
    │   ├── chrome.js          # Atualizado com chrome.runtime.sendMessage / onMessage
    │   └── dom.js             # Mock leve de DOM (document, elements, MutationObserver, Event)
    ├── auth_detector.test.js  # Testes de detecção de login e logout
    ├── tool_selector.test.js  # Testes de ativação do Deep Research
    ├── prompt_injector.test.js# Testes de preenchimento e clique de envio
    └── plan_approver.test.js  # Testes de observação e clique no plano
```

### Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    participant SW as Service Worker
    participant CS as content.js
    participant DOM as Gemini Web DOM

    SW->>DOM: Abre aba https://gemini.google.com/app
    DOM->>CS: Content Script injetado automaticamente
    CS->>CS: authDetector.checkAuth()
    alt Usuário não autenticado
        CS->>SW: sendMessage({ type: "AUTH_REQUIRED" })
        SW->>SW: reportTaskFailure("AUTH_REQUIRED")
    else Usuário logado
        CS->>SW: sendMessage({ type: "GET_ACTIVE_TASK" })
        SW-->>CS: { id: "task-1", prompt: "Pesquisa IA" }
        CS->>DOM: toolSelector.selectDeepResearch()
        CS->>DOM: promptInjector.injectAndSubmit("Pesquisa IA")
        CS->>DOM: planApprover.watchAndApprove()
        Note over DOM,CS: Gemini processa e exibe card do plano
        DOM->>CS: MutationObserver detecta botão "Start research"
        CS->>DOM: button.click()
        CS->>SW: sendMessage({ type: "PLAN_APPROVED", taskId: "task-1" })
    end
```

</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

| Problem | Anti-Pattern to Avoid | Standard Solution |
|---------|-----------------------|-------------------|
| Detecção de plano | `setInterval` a cada 500ms verificando `document.querySelector` | Usar `MutationObserver` observando a árvore de mensagens com timeout defensivo |
| Preenchimento de texto | Atribuir `element.innerText = prompt` ou `element.value = prompt` | Usar `document.execCommand('insertText', false, text)` ou disparar `new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text })` |
| Seleção de botões | Um único seletor estático frágil como `#btn-123` | Matriz de seletores em cascata (`aria-label`, atributos de dados, classes e busca textual PT/EN) |
| Timeout de espera | Loops de espera bloqueantes | Promessas com timeout cancelável via `setTimeout` |

</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### 1. Elementos `contenteditable` ignorando input sintético
- **Sintoma:** O texto aparece na tela, mas o botão de enviar permanece desabilitado ou o Gemini envia mensagem vazia.
- **Causa:** O framework reativo escuta eventos `input` e `selectionchange` nativos; alterar propriedades diretamente não atualiza o Model.
- **Prevenção:** Focar o elemento (`el.focus()`), limpar conteúdo anterior se houver, aplicar `document.execCommand('insertText', false, prompt)` e despachar eventos `input` e `change` com `{ bubbles: true }`.

### 2. Variação de idioma na UI do Gemini
- **Sintoma:** Seletor por texto "Deep Research" falha quando a interface do usuário está em Português ("Pesquisa detalhada" / "Pesquisa aprofundada").
- **Causa:** Strings da UI localizadas dinamicamente pelo Google.
- **Prevenção:** Implementar lista poliglota de termos (`["deep research", "pesquisa aprofundada", "pesquisa detalhada"]`) e buscar tanto em `aria-label` quanto no texto visível de botões e itens de menu.

### 3. Redirecionamento de Login não tratado
- **Sintoma:** Extensão tenta preencher prompt na página de login do Google (`accounts.google.com`) ou congela sem notificar o backend.
- **Causa:** Sessão do usuário expirada.
- **Prevenção:** `authDetector` verifica se a URL atual contém `accounts.google.com` ou se o elemento de login está presente. Caso detectado, emite erro `AUTH_REQUIRED` para a fila local.

</common_pitfalls>

<code_examples>
## Code Examples

### 1. Injeção Sintética de Prompt em Rich Textarea
```javascript
export async function injectPrompt(inputElement, promptText) {
  inputElement.focus();
  // Limpa conteúdo se necessário
  document.execCommand("selectAll", false, null);
  document.execCommand("delete", false, null);

  // Insere texto mantendo integridade do undo stack e framework listeners
  const success = document.execCommand("insertText", false, promptText);
  if (!success) {
    inputElement.textContent = promptText;
  }

  inputElement.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    inputType: "insertText",
    data: promptText
  }));

  inputElement.dispatchEvent(new Event("change", { bubbles: true }));
}
```

### 2. Observador para Aprovação do Plano
```javascript
export function watchAndApprovePlan(container, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const APPROVE_SELECTORS = [
      'button[aria-label*="Start research" i]',
      'button[aria-label*="Iniciar pesquisa" i]',
      'button[aria-label*="Confirmar" i]',
      'button:not([disabled])'
    ];

    const checkForButton = () => {
      for (const selector of APPROVE_SELECTORS) {
        const buttons = Array.from(container.querySelectorAll(selector));
        for (const btn of buttons) {
          const text = (btn.textContent || "").trim().toLowerCase();
          const label = (btn.getAttribute("aria-label") || "").toLowerCase();
          if (text.includes("iniciar") || text.includes("start research") || label.includes("iniciar") || label.includes("start research")) {
            btn.click();
            observer.disconnect();
            clearTimeout(timer);
            return resolve(btn);
          }
        }
      }
    };

    const observer = new MutationObserver(() => {
      checkForButton();
    });

    observer.observe(container, { childList: true, subtree: true });

    // Verifica se já está presente imediatamente
    checkForButton();

    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error("Timeout aguardando botão de aprovação do plano de pesquisa."));
    }, timeoutMs);
  });
}
```

</code_examples>
