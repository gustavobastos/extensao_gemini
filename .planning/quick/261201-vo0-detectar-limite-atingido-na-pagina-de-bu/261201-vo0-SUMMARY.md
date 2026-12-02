---
phase: quick
plan: 261201-vo0
subsystem: extension, backend
tags: [limit-reached, 503_LIMIT_REACHED, dom-detection, error-handling]
completed: 2026-12-02T01:50:00Z
---

# Quick Task 261201-vo0: Detectar limite atingido na página de busca e retornar erro família 500

## Resumo da Implementação

- **`extension/content/researchMonitor.js`**: Adicionadas as funções `matchesLimitReachedText` e `detectLimitReachedInDOM` com a constante `LIMIT_REACHED_ERROR_CODE = "503_LIMIT_REACHED"` para identificar mensagens de "Limite atingido" e variações em português/inglês (ignorando conteúdo do prompt/input do usuário) e integradas ao `watchResearchCompletion`.
- **`extension/content/planApprover.js`**: Verificação síncrona e via `MutationObserver` no `watchAndApprovePlan` para rejeitar imediatamente com `503_LIMIT_REACHED` caso a página exiba limite atingido após o envio do prompt.
- **`extension/content/orchestrator.js` & `extension/content/content.js`**: Checagem preventiva pré-injeção e tratamento estruturado no `catch` para despachar `TASK_FAILED` com `error: "503_LIMIT_REACHED"`. Bundle `content.js` recompilado via `esbuild`.
- **`extension/background/background.js`**: Fechamento automático da aba do Gemini ao receber `TASK_FAILED` com código `503_LIMIT_REACHED`.
- **`backend/app/models.py`**: Documentação atualizada em `FalhaTarefaRequest.codigo` incluindo `503_LIMIT_REACHED`.

## Verificação

- `.venv/bin/pytest -q`: **27 passed**
- `node --test extension/tests/*.test.js`: **101 passed, 0 failed**
