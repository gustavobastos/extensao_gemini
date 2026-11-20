/**
 * Conversor de elementos DOM de resposta do Gemini para Markdown estruturado e limpo.
 * Utiliza TurndownService vendorizado e remove lixo de interface/ações.
 */
import { TurndownService } from "./vendor/turndown.js";

/**
 * Seletores de elementos de interface a serem expurgados antes da conversão.
 */
const UI_ARTIFACT_SELECTORS = [
  "button",
  "[role=\"toolbar\"]",
  ".action-bar",
  ".response-actions",
  "[aria-label*=\"Copy\" i]",
  "[aria-label*=\"Copiar\" i]",
  "[aria-label*=\"thumbs\" i]",
  "[aria-label*=\"share\" i]",
  "[aria-label*=\"Compartilhar\" i]",
  "mat-icon",
  "script",
  "style",
  "noscript",
  "iframe",
  "object",
  "embed",
  ".feedback-container",
  ".copy-button",
  ".thinking-indicator",
  ".thinking-process",
  "thought-container",
  "mat-progress-spinner",
  "mat-progress-bar"
];

/**
 * Remove elementos de interface e tags executáveis/ruidosas de uma árvore DOM.
 * @param {object} element Nó raiz a ser limpo
 */
function sanitizeElement(element) {
  if (!element || !element.querySelectorAll) return;

  for (const selector of UI_ARTIFACT_SELECTORS) {
    try {
      const matches = Array.from(element.querySelectorAll(selector));
      for (const el of matches) {
        if (typeof el.remove === "function") {
          el.remove();
        } else if (el.parentNode && typeof el.parentNode.removeChild === "function") {
          el.parentNode.removeChild(el);
        }
      }
    } catch {
      // Ignora erros caso algum seletor complexo não seja suportado em mock
    }
  }
}

/**
 * Localiza o contêiner do relatório final no DOM do Gemini Web.
 * Prioriza os blocos semânticos de Markdown da resposta mais recente na conversa.
 * @param {object} rootElement Documento ou contêiner pai
 * @returns {object|null} Elemento de relatório ou null se não encontrado
 */
export function findReportContainer(rootElement = typeof document !== "undefined" ? document : null) {
  if (!rootElement) return null;

  // 1. Seletores diretos para o bloco de Markdown ou conteúdo textual da resposta do modelo
  const innerSelectors = [
    ".markdown.markdown-main-panel",
    "message-content .markdown",
    "div.markdown",
    "message-content",
    ".model-response-text",
    ".response-content",
    ".response-container-content",
    ".response-container"
  ];

  // Procura todos os candidatos e pega o último que contenha texto não-vazio
  for (const sel of innerSelectors) {
    try {
      if (typeof rootElement.querySelectorAll === "function") {
        const matches = Array.from(rootElement.querySelectorAll(sel));
        if (matches && matches.length > 0) {
          for (let i = matches.length - 1; i >= 0; i--) {
            const el = matches[i];
            const text = (el.innerText || el.textContent || "").trim();
            if (text.length > 0) {
              return el;
            }
          }
        }
      }
    } catch {
      // Seletor não compatível, tenta o próximo
    }
  }

  // 2. Busca pelo container do último turno do modelo (model-response)
  const turnSelectors = [
    "model-response",
    "[data-test-id*='model-response']",
    ".conversation-container model-response"
  ];

  for (const sel of turnSelectors) {
    try {
      if (typeof rootElement.querySelectorAll === "function") {
        const turns = Array.from(rootElement.querySelectorAll(sel));
        if (turns && turns.length > 0) {
          for (let i = turns.length - 1; i >= 0; i--) {
            const turn = turns[i];
            const inner = turn.querySelector?.(".markdown, message-content, .model-response-text, .response-content");
            if (inner && (inner.innerText || inner.textContent || "").trim().length > 0) {
              return inner;
            }
            if ((turn.innerText || turn.textContent || "").trim().length > 0) {
              return turn;
            }
          }
        }
      }
    } catch {
      // Ignora erro de seletor
    }
  }

  // 3. Fallback inteligente: procura dentro de main / chat-history seletor estrutural
  try {
    const mainChat = rootElement.querySelector?.("main, [role='main'], .chat-history, infinite-scroller");
    if (mainChat) {
      const paragraphs = Array.from(mainChat.querySelectorAll?.("p") || []);
      if (paragraphs && paragraphs.length > 0) {
        const lastP = paragraphs[paragraphs.length - 1];
        const container = lastP.closest?.(".conversation-container, model-response, message-content, div") || lastP.parentElement;
        if (container) return container;
      }
    }
  } catch {}

  // 4. Checa se o próprio elemento recebido corresponde diretamente
  for (const sel of innerSelectors) {
    try {
      if (typeof rootElement.matches === "function" && rootElement.matches(sel)) {
        return rootElement;
      }
    } catch {}
  }

  return null;
}

/**
 * Converte o elemento DOM do relatório em Markdown limpo e semântico.
 * @param {object} reportElement Elemento DOM contendo a resposta
 * @param {object} options Opções adicionais para o TurndownService
 * @returns {string} Texto em Markdown estruturado
 */
export function convertToMarkdown(reportElement, options = {}) {
  if (!reportElement) {
    return "";
  }

  // Clona o nó para não mutar o DOM real da página
  let clone;
  try {
    clone = typeof reportElement.cloneNode === "function"
      ? reportElement.cloneNode(true)
      : reportElement;
  } catch {
    clone = reportElement;
  }

  // Higieniza artefatos visuais e botões
  sanitizeElement(clone);

  let markdown = "";
  try {
    const turndown = new TurndownService({
      headingStyle: "atx",
      codeBlockStyle: "fenced",
      bulletListMarker: "-",
      ...options
    });
    markdown = turndown.turndown(clone);
  } catch (err) {
    console.warn("[Bridge CS] Erro no TurndownService, utilizando fallback de texto estruturado:", err);
  }

  // Fallback seguro: Em nós desconectados no Chromium, clone.innerText retorna vazio.
  // Priorizamos reportElement.innerText (que está conectado e tem layout) e depois textContent.
  if (!markdown || !markdown.trim()) {
    const fallbackText = (typeof reportElement.innerText === "string" && reportElement.innerText.trim())
      ? reportElement.innerText.trim()
      : (clone.textContent || reportElement.textContent || "").trim();

    markdown = fallbackText;
  }

  return markdown ? markdown.trim() : "";
}
