/**
 * Módulo observador MutationObserver para detecção e aprovação autônoma do plano de pesquisa.
 * Aguarda a renderização do card de planejamento e aciona o clique no botão de início/confirmação.
 */
import { detectLimitReachedInDOM, LIMIT_REACHED_ERROR_CODE } from "./researchMonitor.js";

const APPROVAL_KEYWORDS = [
  "start research",
  "iniciar pesquisa",
  "confirmar",
  "approve plan"
];

const APPROVAL_SELECTORS = [
  'button[aria-label*="Start research" i]',
  'button[aria-label*="Iniciar pesquisa" i]',
  'button[aria-label*="Confirmar" i]',
  'button[aria-label*="Approve" i]',
  'gem-icon-button[aria-label*="Start research" i]',
  'gem-icon-button[aria-label*="Iniciar pesquisa" i]',
  'button'
];

/**
 * Checa se um botão corresponde a um botão de aprovação válido e habilitado.
 * @param {MockElement|HTMLElement} btn
 * @returns {boolean}
 */
function isApprovalButton(btn) {
  if (!btn) return false;
  if (btn.disabled || btn.hasAttribute?.("disabled")) {
    return false;
  }

  const label = (btn.getAttribute?.("aria-label") || "").toLowerCase();
  const text = (btn.textContent || "").trim().toLowerCase();

  return APPROVAL_KEYWORDS.some((kw) => label.includes(kw) || text.includes(kw));
}

/**
 * Procura um botão de aprovação de plano no contêiner especificado.
 * @param {MockElement|HTMLElement} container
 * @returns {MockElement|HTMLElement|null}
 */
function findApprovalButton(container) {
  if (!container || typeof container.querySelectorAll !== "function") {
    return null;
  }

  for (const selector of APPROVAL_SELECTORS) {
    const candidates = container.querySelectorAll(selector);
    for (const btn of candidates) {
      if (isApprovalButton(btn)) {
        return btn;
      }
    }
  }

  return null;
}

/**
 * Checa se a geração direta ou resposta do Gemini já está em andamento no DOM.
 * @param {MockElement|HTMLElement} container
 * @returns {boolean}
 */
export function isDirectResponseActive(container) {
  if (!container || typeof container.querySelector !== "function") return false;

  // 1. Botão de stop ativo
  const stopBtn = container.querySelector(
    'button[aria-label*="Stop" i], button[aria-label*="Interromper" i], button[aria-label*="Parar" i], [role="button"][aria-label*="Stop" i], gem-icon-button[aria-label*="Stop" i], gem-icon-button[aria-label*="Parar" i]'
  );
  if (stopBtn && !stopBtn.disabled) return true;

  // 2. Indicadores de carregamento/geração
  const isGen = container.querySelector(
    '[data-is-generating="true"], .loading, .thinking-indicator, mat-progress-bar, mat-progress-spinner, [data-is-thinking="true"], .sparkle-spinner'
  );
  if (isGen) return true;

  // 3. Container de resposta do modelo já presente e com conteúdo
  const responseEl = container.querySelector(
    'message-content, .model-response-text, div.markdown-main-panel, div.markdown'
  );
  if (responseEl && (responseEl.innerText || responseEl.textContent || "").trim().length > 0) {
    return true;
  }

  return false;
}

/**
 * Observa o contêiner aguardando o surgimento do botão de aprovação do plano e executa o clique.
 * @param {MockElement|HTMLElement} container Contêiner a ser observado (padrão document.body)
 * @param {number} timeoutMs Tempo máximo de espera antes de abortar
 * @returns {Promise<{ approved: boolean, buttonText: string, directResponse?: boolean }>}
 */
export function watchAndApprovePlan(
  container = typeof document !== "undefined" ? document.body : null,
  timeoutMs = 60000,
  options = {}
) {
  return new Promise((resolve, reject) => {
    if (!container) {
      return reject(new Error("CONTAINER_NOT_AVAILABLE"));
    }

    // 0. Verificação inicial síncrona de limite atingido
    const immediateLimit = detectLimitReachedInDOM(container);
    if (immediateLimit) {
      return reject(new Error(`${LIMIT_REACHED_ERROR_CODE}: ${immediateLimit.message}`));
    }

    // 1. Verificação inicial síncrona de botão de aprovação
    const immediateBtn = findApprovalButton(container);
    if (immediateBtn) {
      const text = (immediateBtn.textContent || immediateBtn.getAttribute?.("aria-label") || "").trim();
      immediateBtn.click();
      return resolve({ approved: true, buttonText: text });
    }

    // 2. Verificação inicial síncrona de geração direta iniciada
    if (options.allowDirectResponse !== false && isDirectResponseActive(container)) {
      return resolve({ approved: false, directResponse: true, buttonText: "DIRECT_GENERATION" });
    }

    let observer = null;
    let timer = null;

    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    // 3. Configura MutationObserver para detecção reativa
    const MutationObserverClass = typeof MutationObserver !== "undefined" ? MutationObserver : null;
    if (MutationObserverClass) {
      observer = new MutationObserver(() => {
        const limitInfo = detectLimitReachedInDOM(container);
        if (limitInfo) {
          cleanup();
          reject(new Error(`${LIMIT_REACHED_ERROR_CODE}: ${limitInfo.message}`));
          return;
        }

        const btn = findApprovalButton(container);
        if (btn) {
          const text = (btn.textContent || btn.getAttribute?.("aria-label") || "").trim();
          cleanup();
          btn.click();
          resolve({ approved: true, buttonText: text });
          return;
        }

        // Se geração direta começou sem card de plano (ex: chat padrão com busca na web)
        if (options.allowDirectResponse !== false && isDirectResponseActive(container)) {
          cleanup();
          resolve({ approved: false, directResponse: true, buttonText: "DIRECT_GENERATION" });
          return;
        }
      });

      observer.observe(container, {
        childList: true,
        subtree: true
      });
    }

    // 4. Timeout de segurança defensivo
    timer = setTimeout(() => {
      // Checagem defensiva de última chance antes de lançar erro
      if (options.allowDirectResponse !== false && isDirectResponseActive(container)) {
        cleanup();
        return resolve({ approved: false, directResponse: true, buttonText: "DIRECT_GENERATION" });
      }
      cleanup();
      reject(new Error("PLAN_APPROVAL_TIMEOUT"));
    }, timeoutMs);
  });
}
