---
quick_id: "261120-l7x"
slug: "pular-passo-de-selecionar-ferramenta-dee"
description: "Pular o passo de selecionar a ferramenta Deep Research no Content Script"
created: "2026-11-20T18:17:00.000Z"
completed: "2026-11-20T18:18:00.000Z"
status: complete
---

# Quick Task Summary: Pular Seleção da Ferramenta Deep Research

## O que foi feito
1. **Pulo da Seleção de Ferramenta por Padrão**:
   - Atualizado `extension/content/orchestrator.js` para não executar `selectDeepResearch(doc)` por padrão, passando diretamente da checagem de autenticação/tarefa para a injeção do prompt.
   - Mantido suporte opcional caso desejado via flag `enableToolSelection: true`.
2. **Reempacotamento do Bundle**:
   - Recompilado `extension/content/content.js` com o `esbuild`.
3. **Testes**:
   - Ajustado `extension/tests/content.test.js` para validar o fluxo padrão (sem clique na ferramenta) e o fluxo explícito com flag.
   - Suíte de testes do Content Script e Pytest aprovadas com 100% de sucesso.
