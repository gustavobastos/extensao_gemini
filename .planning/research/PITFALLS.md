# Pitfalls Research

**Domain:** Bridge Autônoma Gemini Deep Research
**Researched:** 2026-11-20
**Confidence:** HIGH

## Critical Pitfalls

### Pitfall 1: Service Worker do Manifest V3 Suspenso por Inatividade

**What goes wrong:**
O Service Worker (`background.js`) entra em modo inativo (dorme) após 30 segundos sem eventos. Como as pesquisas Deep Research podem levar de 5 a 20 minutos, timers JS (`setTimeout` / `setInterval`) no Service Worker são congelados e a tarefa parece perdida.

**Why it happens:**
Mudança arquitetural intencional do Chrome Manifest V3 para economizar memória e bateria.

**How to avoid:**
1. A inteligência de espera NÃO deve depender de um timer no Service Worker.
2. O `content.js` (que roda na aba ativa do Gemini) NUNCA dorme enquanto a página estiver aberta.
3. Quando a pesquisa terminar, o `content.js` dispara `chrome.runtime.sendMessage()`, o que automaticamente acorda o Service Worker para receber o resultado e disparar o HTTP POST para o backend.
4. Para o polling de novas tarefas, utilizar exclusivamente `chrome.alarms`.

---

### Pitfall 2: Disparo de Eventos DOM Incompatíveis com Framework Reativo do Gemini

**What goes wrong:**
Atribuir texto diretamente a `element.value = "meu prompt"` ou `element.textContent = "..."` não sensibiliza o estado interno (Angular / Lit / React) do Gemini Web. O botão de enviar permanece desabilitado ou o input é apagado no clique.

**Why it happens:**
Frameworks modernos escutam eventos sintéticos e propriedades protegidas.

**How to avoid:**
Usar sequência canônica de eventos:
- Focar o elemento (`element.focus()`).
- Inserir texto via `document.execCommand('insertText', false, text)` ou disparar `InputEvent('input', { bubbles: true })` e `Event('change', { bubbles: true })`.
- Pequenos delays (100-200ms) entre foco, digitação e clique no botão de envio.

---

### Pitfall 3: Seletores CSS Quebradiços por Obfuscação de Classes

**What goes wrong:**
Google Gemini atualiza suas compilações frequentemente, mudando nomes de classes gerados automaticamente (ex: `.gU3f_x`). Qualquer automação que dependa dessas classes quebra.

**Why it happens:**
Builds com minificação e obfuscação contínua da interface web do Google.

**How to avoid:**
Usar seletores semânticos e atributos estáveis:
- Atributos de acessibilidade: `aria-label`, `role`, `tagname`.
- Busca contextual de nós de texto (ex: botão contendo o texto "Pesquisa aprofundada" ou "Iniciar pesquisa").
- Estratégia de seletores de fallback em cascata com fallbacks bem definidos.

---

### Pitfall 4: Perda de Fontes e Citações na Conversão Markdown

**What goes wrong:**
O Gemini Web renderiza links e citações em badges flutuantes ou componentes customizados (`<custom-citation-chip>`). Uma conversão cega de HTML para Markdown pode descartar os links originais das fontes.

**Why it happens:**
Componentes customizados não são tags HTML nativas padrão (`<a>`).

**How to avoid:**
Antes de passar o HTML para o Turndown, o `content.js` deve inspecionar os elementos de citação, extrair as URLs e títulos, e injetá-los explicitamente ou anexá-los como seção de fontes estruturada no payload retornado.

---

### Pitfall 5: Ausência de Sessão Google (Logout / Exclusão de Cookies)

**What goes wrong:**
Se o usuário deslogar ou a sessão expirar, o Gemini redireciona para `accounts.google.com`. A extensão fica tentando achar o input de chat indefinidamente.

**Why it happens:**
Expirou o login ou perfil errado do navegador.

**How to avoid:**
Content script detecta URL de redirecionamento ou ausência de container principal por mais de 10s e reporta imediatamente via `POST /falha-tarefa` com código `AUTH_REQUIRED`, permitindo alerta imediato ao operador.

---
*Pitfalls research for: Gemini Web Deep Research Bridge*
*Researched: 2026-11-20*
