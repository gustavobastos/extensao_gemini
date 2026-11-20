---
status: resolved
trigger: "Erro no TurndownService, utilizando fallback de texto estruturado / A solução não conseguiu recuperar a resposta. E a tarefa ficou marcada como 'falha'"
created: 2026-11-20T21:03:00Z
updated: 2026-11-20T23:05:00Z
---

# Debug Session: Falha no TurndownService e Recuperação do Relatório

## Causa Raiz
1. **Incompatibilidade de `HTMLCollection` no Browser real (`turndown.js`)**:
   - No navegador Chrome real, `element.children` é uma `HTMLCollection` nativa e `element.childNodes` é uma `NodeList`.
   - O Turndown vendorizado chamava `children.map(...)`, `children.filter(...)` e `children.find(...)` diretamente. No V8, `HTMLCollection` não possui o método `.map()`, disparando a exceção `TypeError: children.map is not a function`.
   - Além disso, `children` omite TextNodes (`nodeType === 3`). Ao iterar apenas `children`, qualquer texto irmão de tags (ex: `<p>texto <b>negrito</b> texto</p>`) era ignorado.
2. **`innerText` vazio em nós desconectados no Chromium**:
   - Ao capturar a exceção do Turndown, o fallback executava `clone.innerText`. No motor Blink/Chromium, nós desconectados criados por `cloneNode(true)` que não pertencem ao layout tree retornam `""` para `innerText`.
   - Sem texto no fallback, o relatório final ficava vazio ou caía em fallback genérico.
3. **Falha na Entrega à API Local**:
   - Como o relatório ou fontes podiam ser rejeitados ou vazios, a chamada para `/concluir-tarefa` falhava com status 422/404, acionando o reporte de `API_DELIVERY_FAILED` e marcando a tarefa como `falha`.

## Solução Definitiva Aplicada
1. **Compatibilidade Total do Turndown com o DOM Real**:
   - Em [extension/content/vendor/turndown.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/vendor/turndown.js), todos os acessos a coleções de nós foram convertidos com `Array.from(node.childNodes || node.children || [])`.
   - Tratamento explícito de `nodeType === 3` (TextNode), preservando texto puro, inline formatting e sub-árvores sem quebras.
   - Adicionado teste unitário cobrindo objetos que emulam `HTMLCollection` sem `.map()` nativo.
2. **Fallback Seguro de Extração de Texto**:
   - Em [extension/content/markdownConverter.js](file:///home/gustavo/projetos/extensao_gemini/extension/content/markdownConverter.js), se o Turndown falhar, o fallback agora lê `reportElement.innerText` (o elemento original conectado ao DOM que possui layout) antes de recorrer a `clone.textContent`.
3. **Log de Resposta da API**:
   - Em [extension/background/api.js](file:///home/gustavo/projetos/extensao_gemini/extension/background/api.js), adicionado log detalhado com o corpo exato da resposta em caso de retorno não-200.
4. **Reempacotamento e Testes**:
   - Bundle `extension/content/content.js` recompilado com `esbuild`.
   - 93 testes Node.js da extensão e 25 testes Pytest do backend executados com 100% de sucesso (118 testes no total).
