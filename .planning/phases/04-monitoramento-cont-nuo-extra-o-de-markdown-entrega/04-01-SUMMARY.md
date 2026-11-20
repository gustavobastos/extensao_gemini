---
phase: 04-monitoramento-cont-nuo-extra-o-de-markdown-entrega
plan: 01
status: complete
date: 2026-11-20
requirements_met:
  - DOM-05
  - DOM-06
artifacts:
  - extension/content/vendor/turndown.js
  - extension/content/markdownConverter.js
  - extension/content/researchMonitor.js
  - extension/tests/markdown_converter.test.js
  - extension/tests/research_monitor.test.js
---

# Summary: Plan 04-01 — Monitoramento Contínuo e Conversão de Markdown

Implementação completa dos módulos de monitoramento contínuo assíncrono (`researchMonitor.js`), da biblioteca Turndown vendorizada standalone (`vendor/turndown.js`) e do conversor semântico de HTML para Markdown (`markdownConverter.js`), com cobertura de testes unitários automatizados.

## O Que Foi Construído

1. **Turndown Vendorizado Standalone (`extension/content/vendor/turndown.js`)**:
   - Implementado como módulo ES autocontido sem dependências externas.
   - Suporte completo a conversão de cabeçalhos ATX (`#`), blocos de código com linguagem fenced (```` ``` ````), ênfase, listas ordenadas e não ordenadas com marcadores `-`, tabelas GFM e blockquotes.

2. **Conversor e Sanitizador de DOM (`extension/content/markdownConverter.js`)**:
   - `convertToMarkdown`: Clona o nó alvo deep para não alterar a página real, remove elementos e ações de interface (`button`, `[role="toolbar"]`, `.action-bar`, `.response-actions`, ícones de cópia e feedback) e aplica Turndown com opções semânticas.
   - `findReportContainer`: Localiza o contêiner do relatório final de resposta no Gemini Web (`model-response`, `.model-response-text`, `.response-container-content`, `div.markdown`).

3. **Monitor Contínuo Assíncrono (`extension/content/researchMonitor.js`)**:
   - `watchResearchCompletion`: Monitora reativamente a geração do relatório através da presença/ausência de botões de parada (`Stop`, `Interromper`, `Parar`), indicadores de geração (`data-is-generating`, `.thinking-indicator`, spinners) e estabilização de mutações no DOM com debounce.
   - Detecção de erros no DOM com rejeição explícita.
   - Emissão de heartbeats periódicos para manter o Service Worker ativo.
   - Limpeza defensiva de todos os timers e observadores na conclusão ou erro.

4. **Testes Unitários Automatizados (`extension/tests/`)**:
   - `markdown_converter.test.js`: 6 testes unitários validando parsing estruturado, fenced code blocks, expurgação de botões de cópia e tratamento de nós nulos.
   - `research_monitor.test.js`: 5 testes unitários validando conclusão imediata, conclusão reativa com remoção de botão, heartbeats, detecção de erro e timeout defensivo.

## Verificação

- Todos os 11 testes de `markdown_converter.test.js` e `research_monitor.test.js` passaram em 688ms.
- A suíte completa da extensão (57 testes) passou em 850ms com 100% de sucesso.
