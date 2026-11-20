---
quick_id: "261120-lz1"
slug: "clique-envio-pesquisa"
description: "Garantir clique e submissão infalível do botão de envio no Gemini Web"
created: "2026-11-20T20:15:00.000Z"
completed: "2026-11-20T20:18:00.000Z"
status: complete
---

# Quick Task Summary: Clique e Submissão Infalível do Botão de Envio no Gemini Web

## O que foi feito
1. **Injeção de Texto e Sincronização Reativa Robusta**:
   - Ajustada a injeção em `promptInjector.js` para posicionar `Selection` e `Range` diretamente dentro do bloco de texto antes de `execCommand("insertText")`.
   - Disparo explícito de evento `beforeinput` com `inputType: "insertText"`.
   - Fallback que preserva ou cria o nó `<p>` dentro do editor caso o `execCommand` não reflita o texto, evitando corromper o modelo do editor rich-text.
   - Despacho em cascata de eventos `input` e `change` (`composed: true`, `bubbles: true`) para o nó interno, o container contenteditable e o hospedeiro `<rich-textarea>`.
2. **Resolução Abrangente de Alvos Clicáveis (`resolveClickableTarget`)**:
   - Criação da função `resolveClickableTarget(el)` que perfura `shadowRoot` de web components (ex: `gem-icon-button.send-button`), resolve botões internos aninhados em wrappers e sobe para botões pais caso ícones/SVGs sejam selecionados.
   - Ampliação dos seletores conhecidos com suporte a `gem-icon-button.send-button button`, `gem-icon-button.send-button`, `button.send-button`, seletores semânticos e textos de ícone (`send`, `enviar`).
3. **Clique Confiável com Desbloqueio Forçado e Duplo Disparo**:
   - Se o botão de envio for localizado no DOM mas o framework do Gemini mantiver atributos `aria-disabled="true"` pendentes após o timeout de espera, o script agora NUNCA desiste do botão: remove ativamente flags `disabled` e dispara a sequência completa de interação (`pointerdown`, `mousedown`, retenção humana de 50ms, `pointerup`, `mouseup`, `click`, `.click()`).
   - Aplicação de duplo disparo com `KeyboardEvent` de `Enter` no input ativo com `composed: true`, garantindo submissão imediata da pesquisa.
4. **Reempacotamento e Testes**:
   - Bundle `extension/content/content.js` recompilado com `esbuild`.
   - Adicionados testes unitários para `resolveClickableTarget` e `gem-icon-button.send-button`.
   - 85 testes Node.js e 25 testes Pytest executados com 100% de sucesso.
