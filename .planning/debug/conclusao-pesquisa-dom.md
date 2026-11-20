---
status: resolved
trigger: "Parece que a solução não está sabendo lidar com o final da pesquisa. Pois a aplicação abre o site corretamente. Faz a pesquisa mas não altera o status para concluída. É preciso também, recuperar o conteúdo da pesquisa e e exibi-lo na interface grafica"
created: 2026-11-20T22:45:00Z
updated: 2026-11-20T22:50:00Z
---

# Debug Session: Detecção Confiável do Final da Pesquisa e Captura do Relatório

## Causa Raiz Identificada
1. **Falso Positivo de Geração Ativa por Elementos Ocultos (`isGenerationActive`)**:
   - `isGenerationActive` utilizava `container.querySelector()` para seletores como `.loading`, `mat-progress-spinner`, `mat-progress-bar` e botões de `Stop/Parar` sem checar visibilidade real (`checkVisibility`, `display: none`, `visibility: hidden`).
   - O framework Angular/Wiz do Gemini Web mantém elementos estruturais na árvore do DOM (por exemplo, menus, microfone, uploads ou botões de controle desativados) mesmo com a resposta concluída.
   - Como `isGenerationActive` retornava permanentemente `true`, a função `watchResearchCompletion` nunca concluía a espera (nem por debounce, nem por estabilidade de conteúdo).
2. **Fechamento Prematuro da Aba**:
   - Com o monitor travado aguardando o fim da pesquisa que já havia acabado visualmente, a aba permanecia aberta indefinidamente até ser fechada manualmente pelo usuário ou pelo navegador, disparando o evento `TAB_CLOSED_PREMATURELY` no Service Worker e marcando a tarefa como `falha` sem persistir o relatório.
3. **Seleção de Turno e Contêiner no DOM**:
   - Em `findReportContainer`, a varredura priorizava nós fragmentados (`div.markdown`), correndo o risco de capturar apenas a última subseção do texto em vez da resposta completa (`<model-response>` e `<message-content>`).
4. **Falta de Indicadores Positivos de Conclusão**:
   - A automação dependia exclusivamente da ausência de mutações e do sumiço de indicadores. Faltavam verificações positivas de conclusão, como o reaparecimento do botão de envio (`Enviar`/`Send`) e o surgimento das ações da resposta (`Copiar`, `Compartilhar`, `Gostei`).

## Soluções Aplicadas
1. **Verificação Estrita de Visibilidade (`isElementVisible`)**:
   - Implementada função `isElementVisible(el)` em [extension/content/researchMonitor.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/researchMonitor.js), utilizando `checkVisibility()`, `getComputedStyle`, atributos `aria-hidden`/`hidden` e detecção de `display: none`.
   - `isGenerationActive` agora ignora totalmente spinners e botões ocultos.
2. **Indicadores Positivos de Conclusão (`hasResponseCompleted`)**:
   - Criada a função `hasResponseCompleted(container)` para detectar a presença visível de botões de ação do turno do modelo (`Copiar`, `Compartilhar`, feedback) e o reaparecimento do botão `Enviar`.
   - Conclusão imediata da espera assim que esses elementos surgem e o texto da resposta estabiliza.
3. **Seleção Integral do Relatório no DOM (`findReportContainer`)**:
   - Em [extension/content/markdownConverter.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/markdownConverter.js), invertida a prioridade para selecionar o último turno `<model-response>` e seu contêiner principal `<message-content>` ou `.markdown-main-panel`, garantindo a extração integral de todas as seções e tabelas.
4. **Desenvelopamento de URLs do Google em Fontes (`sourceExtractor.js`)**:
   - Em [extension/content/sourceExtractor.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/sourceExtractor.js), adicionado suporte a URLs de redirecionamento `google.com/url?q=...` para extrair links diretos de fontes externas.
5. **Recompilação e Validação**:
   - Script `extension/content/content.js` reempacotado via `esbuild`.
   - 92 testes unitários da extensão Node.js e 25 testes do backend aprovados com 100% de sucesso.
