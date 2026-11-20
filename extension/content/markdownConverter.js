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
  ".copy-button"
];

/**
 * Remove elementos de interface e tags executáveis/ruidosas de uma árvore DOM.
 * @param {object} element Nó raiz a ser limpo
 */
function sanitizeElement(element) {
  if (!element || !element.querySelectorAll) return;

  for (const selector of UI_ARTIFACT_SELECTORS) {
    try {
      const matches = element.querySelectorAll(selector);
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
 * @param {object} rootElement Documento ou contêiner pai
 * @returns {object|null} Elemento de relatório ou null se não encontrado
 */
export function findReportContainer(rootElement) {
  if (!rootElement) return null;

  const candidateSelectors = [
    "model-response:last-of-type",
    ".model-response-text:last-of-type",
    ".response-container-content",
    "div.markdown:last-of-type",
    "model-response",
    ".model-response-text",
    ".response-container",
    "div.markdown"
  ];

  for (const sel of candidateSelectors) {
    try {
      if (typeof rootElement.matches === "function" && rootElement.matches(sel)) {
        return rootElement;
      }
      if (typeof rootElement.querySelector === "function") {
        const found = rootElement.querySelector(sel);
        if (found) return found;
      }
    } catch {
      // Seletor não compatível com o ambiente, tenta o próximo
    }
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
  const clone = typeof reportElement.cloneNode === "function"
    ? reportElement.cloneNode(true)
    : reportElement;

  // Higieniza artefatos visuais
  sanitizeElement(clone);

  const turndown = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    ...options
  });

  const markdown = turndown.turndown(clone);
  return markdown ? markdown.trim() : "";
}
