---
quick_id: "261120-lw5"
slug: "corrigir-clique-botao-enviar"
description: "Garantir localização e acionamento confiável do botão de envio no Gemini Web"
created: "2026-11-20T20:02:00.000Z"
completed: "2026-11-20T20:04:00.000Z"
status: complete
---

# Quick Task Summary: Correção do Clique no Botão de Envio do Gemini Web

## O que foi feito
1. **Validação Rigorosa de Estado Habilitado (`isButtonReady`)**:
   - Criada função `isButtonReady(btn)` que valida se o botão não possui `disabled`, `aria-disabled="true"`, classe `disabled` ou `mat-button-disabled`.
   - Isso evita que o script tente clicar prematuramente enquanto o botão ainda está no estado desabilitado do framework Google Wiz.
2. **Varredura Semântica Resiliente (`findSendButton`)**:
   - Ampliados os seletores conhecidos e adicionada varredura dinâmica em `button`, `[role='button']` e `mat-icon` por `aria-label`, `mattooltip`, `title` e `data-testid` (em português e inglês), com descarte de botões de microfone/voz e anexo.
3. **Re-obtenção do Nó no DOM e Disparo Completo**:
   - Após a pausa de estabilização do prompt, o botão é reobtido no DOM para evitar referências desanexadas (*detached nodes*) causadas por re-renderizações da toolbar do Gemini.
   - Aplica foco explícito no botão e despacha sequência completa de eventos (`pointerdown`, `mousedown`, pausa, `pointerup`, `mouseup`, `click` e `.click()`).
   - Caso o botão não esteja disponível após o timeout, o envio via teclado (Enter) agora é disparado no elemento ativo com eventos `keydown`, `keypress` e `keyup`.
4. **Reempacotamento e Testes**:
   - Bundle `extension/content/content.js` recompilado com `esbuild`.
   - 83 testes Node.js da extensão e 25 testes Pytest do backend executados com 100% de sucesso.
