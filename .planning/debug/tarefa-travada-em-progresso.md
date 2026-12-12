---
status: resolved
trigger: "Uncaught SyntaxError: Cannot use import statement outside a module em content/content.js"
created: "2026-11-20T17:48:00Z"
updated: "2026-11-20T17:56:45Z"
---

# Debug Session: SyntaxError em content.js e Tarefas Travadas

## Causa Raiz
No Chrome Manifest V3, content scripts listados em `content_scripts` não suportam `import` ou `export` (nem dinâmico `await import()` direto no content script clássico em versões do Chrome). O V8 dispara `SyntaxError: Cannot use import statement outside a module`.

## Solução Definitiva Aplicada
1. Compilação e empacotamento do content script com o `esbuild` em uma IIFE totalmente autônoma em [extension/content/content.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/content.js).
2. Verificação de que [extension/content/content.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/content.js) não contém nenhuma declaração `import` ou `export`.
3. Todos os testes unitários e de integração (77 testes Node.js e 20 testes Pytest) executados e aprovados.
4. Tarefas resetadas para `status = 'pendente'` no SQLite.
