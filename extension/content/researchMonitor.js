/**
 * Monitor contínuo assíncrono para observação da conclusão de pesquisas Deep Research no Gemini Web.
 * Detecta streaming, término de geração, estabilização do DOM, falhas e emite heartbeats periódicos.
 */

const STOP_BUTTON_SELECTORS = [
  "button[aria-label*=\"Stop\" i]",
  "button[aria-label*=\"Interromper\" i]",
  "button[aria-label*=\"Parar\" i]",
  "[role=\"button\"][aria-label*=\"Stop\" i]",
  "[role=\"button\"][aria-label*=\"Parar\" i]",
  "[role=\"button\"][aria-label*=\"Interromper\" i]",
  "gem-icon-button[aria-label*=\"Stop\" i]",
  "gem-icon-button[aria-label*=\"Parar\" i]",
  "gem-icon-button[aria-label*=\"Interromper\" i]"
];

const GENERATING_SELECTORS = [
  "[data-is-generating=\"true\"]",
  ".thinking-indicator",
  "mat-progress-spinner",
  "mat-progress-bar",
  ".loading",
  "[data-is-thinking=\"true\"]",
  ".sparkle-spinner"
];

const ERROR_SELECTORS = [
  ".error-message",
  "[data-test-id*=\"error\"]"
];

export const LIMIT_REACHED_ERROR_CODE = "503_LIMIT_REACHED";

const LIMIT_REACHED_PATTERNS = [
  /limite\s+(?:de\s+[\w\s]{0,25})?(?:foi\s+)?atingido/i,
  /atingiu\s+(?:o|seu)\s+limite/i,
  /limit\s+(?:has\s+been\s+)?reached/i,
  /reached\s+(?:your|the)\s+(?:[\w\s]{0,25})?limit/i,
  /usage\s+limit/i,
  /quota\s+exceeded/i
];

const LIMIT_CONTAINER_SELECTORS = [
  "[role=\"alert\"]",
  "[role=\"dialog\"]",
  "[role=\"status\"]",
  ".error-message",
  "[data-test-id*=\"error\"]",
  "mat-snack-bar-container",
  ".cdk-overlay-container",
  ".snackbar",
  ".banner",
  "message-content",
  ".markdown",
  ".model-response-text",
  ".response-content",
  "model-response"
];

const USER_INPUT_SELECTOR = "user-query, .user-query, [data-message-author='user'], rich-textarea, textarea, input";

const RESPONSE_ACTION_SELECTORS = [
  "button[aria-label*=\"Copiar\" i]",
  "button[aria-label*=\"Copy\" i]",
  "button[aria-label*=\"Compartilhar\" i]",
  "button[aria-label*=\"Share\" i]",
  "button[aria-label*=\"Gostei\" i]",
  "button[aria-label*=\"Good response\" i]",
  "button[aria-label*=\"Não gostei\" i]",
  "button[aria-label*=\"Bad response\" i]",
  ".response-actions",
  ".message-actions",
  "[data-test-id*=\"copy\"]"
];

const READY_SEND_BUTTON_SELECTORS = [
  "button[aria-label*=\"Enviar\" i]",
  "button[aria-label*=\"Send\" i]",
  "gem-icon-button[aria-label*=\"Enviar\" i]",
  "gem-icon-button[aria-label*=\"Send\" i]",
  ".send-button button",
  "button.send-button"
];

/**
 * Checa se um elemento do DOM está efetivamente visível na página.
 * @param {HTMLElement|object} el Elemento a verificar
 * @returns {boolean}
 */
export function isElementVisible(el) {
  if (!el) return false;
  if (el.disabled || el.hasAttribute?.("disabled")) return false;
  if (el.getAttribute?.("aria-disabled") === "true") return false;
  if (el.hidden || el.getAttribute?.("aria-hidden") === "true") return false;

  // Checagem de classes comuns de ocultação
  if (el.classList) {
    if (el.classList.contains("hidden") || el.classList.contains("display-none") || el.classList.contains("invisible")) {
      return false;
    }
  }

  // Checagem em navegadores reais
  if (typeof window !== "undefined") {
    if (typeof el.checkVisibility === "function") {
      try {
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
          return false;
        }
      } catch {
        // Fallback defensivo
      }
    }

    if (window.getComputedStyle) {
      try {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
          return false;
        }
      } catch {
        // Ignora erro de getComputedStyle
      }
    }

    if (el.offsetParent === null) {
      if (window.getComputedStyle) {
        try {
          const style = window.getComputedStyle(el);
          if (style.position !== "fixed") {
            return false;
          }
        } catch {
          return false;
        }
      } else {
        return false;
      }
    }
  }

  // Fallback para ambientes de mock/testes
  const inlineStyle = el.getAttribute?.("style") || "";
  if (
    inlineStyle.includes("display: none") ||
    inlineStyle.includes("display:none") ||
    inlineStyle.includes("visibility: hidden") ||
    inlineStyle.includes("opacity: 0")
  ) {
    return false;
  }

  return true;
}

/**
 * Verifica se há elementos que indiquem geração ativa de resposta no contêiner.
 * Só considera botões ou indicadores que estejam de fato visíveis.
 * @param {object} container Elemento raiz de busca
 * @returns {boolean}
 */
export function isGenerationActive(container) {
  if (!container || !container.querySelectorAll) return false;

  // 1. Checa botões de Stop/Parar visíveis
  for (const sel of STOP_BUTTON_SELECTORS) {
    const btns = container.querySelectorAll(sel);
    for (const btn of btns) {
      if (isElementVisible(btn)) {
        return true;
      }
    }
  }

  // 2. Checa indicadores de carregamento visíveis
  for (const sel of GENERATING_SELECTORS) {
    const indicators = container.querySelectorAll(sel);
    for (const indicator of indicators) {
      if (isElementVisible(indicator)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Verifica se a interface já apresenta indicadores positivos de conclusão de resposta.
 * @param {object} container Elemento raiz de busca
 * @returns {boolean}
 */
export function hasResponseCompleted(container) {
  if (!container || !container.querySelectorAll) return false;

  // 1. Botões de ação do turno de resposta visíveis
  for (const sel of RESPONSE_ACTION_SELECTORS) {
    const actions = container.querySelectorAll(sel);
    for (const act of actions) {
      if (isElementVisible(act)) {
        return true;
      }
    }
  }

  // 2. Botão de envio reabilitado e visível
  for (const sel of READY_SEND_BUTTON_SELECTORS) {
    const btns = container.querySelectorAll(sel);
    for (const btn of btns) {
      if (isElementVisible(btn) && !btn.disabled) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Localiza o texto do turno de resposta mais recente do modelo.
 * @param {object} container Elemento raiz
 * @returns {string} Texto da resposta mais recente
 */
export function getLatestModelResponseText(container) {
  if (!container || !container.querySelectorAll) return "";

  // Procura turnos do modelo em ordem reversa
  const turnCandidates = [
    "model-response",
    "[data-test-id*='model-response']",
    ".conversation-container model-response",
    "div[data-message-author='model']",
    ".model-turn"
  ];

  for (const sel of turnCandidates) {
    const turns = container.querySelectorAll(sel);
    if (turns && turns.length > 0) {
      for (let i = turns.length - 1; i >= 0; i--) {
        const turn = turns[i];
        const inner = turn.querySelector?.("message-content, .markdown, .model-response-text, .response-content");
        const text = (inner?.innerText || inner?.textContent || turn?.innerText || turn?.textContent || "").trim();
        if (text.length > 0) {
          return text;
        }
      }
    }
  }

  // Fallback: busca direta por message-content / markdown fora de user-query
  const contentCandidates = container.querySelectorAll("message-content, .markdown, .model-response-text, .response-content");
  if (contentCandidates && contentCandidates.length > 0) {
    for (let i = contentCandidates.length - 1; i >= 0; i--) {
      const el = contentCandidates[i];
      if (el.closest && el.closest("user-query, .user-query, [data-message-author='user']")) {
        continue;
      }
      const text = (el.innerText || el.textContent || "").trim();
      if (text.length > 0) {
        return text;
      }
    }
  }

  return "";
}

/**
 * Normaliza texto para comparação insensível a acentos e múltiplos espaços.
 * @param {string} text
 * @returns {string}
 */
function normalizeForLimitCheck(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Verifica se um texto indica que o limite de uso/pesquisa foi atingido.
 * @param {string} text
 * @returns {boolean}
 */
export function matchesLimitReachedText(text) {
  const normalized = normalizeForLimitCheck(text);
  if (!normalized) return false;
  return LIMIT_REACHED_PATTERNS.some((pattern) => pattern.test(normalized));
}

function isUserInputNode(el) {
  if (!el) return false;
  if (typeof el.matches === "function" && el.matches(USER_INPUT_SELECTOR)) return true;
  if (typeof el.closest === "function" && el.closest(USER_INPUT_SELECTOR)) return true;
  return false;
}

function findLimitElementOutsideUserInput(node) {
  if (!node || isUserInputNode(node)) return null;

  const hasUserInputDescendant = typeof node.querySelector === "function" && Boolean(node.querySelector(USER_INPUT_SELECTOR));
  if (!hasUserInputDescendant) {
    const rawText = (node.innerText || node.textContent || "").trim();
    return matchesLimitReachedText(rawText) ? node : null;
  }

  const children = node.children || [];
  for (const child of children) {
    const found = findLimitElementOutsideUserInput(child);
    if (found) return found;
  }
  return null;
}

/**
 * Verifica se há indicação de limite atingido na página de busca do Gemini.
 * Ignora conteúdo digitado ou enviado pelo próprio usuário.
 * @param {object} container Elemento raiz de busca (ex: document.body ou document)
 * @returns {{ code: string, element: object, message: string }|null}
 */
export function detectLimitReachedInDOM(container) {
  if (!container) return null;
  const root = container.body || container;

  if (typeof root.querySelectorAll === "function") {
    for (const sel of LIMIT_CONTAINER_SELECTORS) {
      const candidates = root.querySelectorAll(sel);
      for (const el of candidates) {
        if (isUserInputNode(el)) continue;
        const rawText = (el.innerText || el.textContent || "").trim();
        if (matchesLimitReachedText(rawText)) {
          return {
            code: LIMIT_REACHED_ERROR_CODE,
            element: el,
            message: rawText
          };
        }
      }
    }

    const fallbackEl = findLimitElementOutsideUserInput(root);
    if (fallbackEl) {
      const rawText = (fallbackEl.innerText || fallbackEl.textContent || "").trim();
      return {
        code: LIMIT_REACHED_ERROR_CODE,
        element: fallbackEl,
        message: rawText
      };
    }
  }

  return null;
}

/**
 * Verifica se há mensagens de erro explícitas na interface.
 * @param {object} container Elemento raiz de busca
 * @returns {object|null} Elemento de erro ou null
 */
export function detectErrorInDOM(container) {
  if (!container || !container.querySelector) return null;

  for (const sel of ERROR_SELECTORS) {
    const errEl = container.querySelector(sel);
    if (errEl) return errEl;
  }

  return null;
}

/**
 * Aguarda a conclusão contínua da pesquisa Deep Research.
 * 
 * @param {object} container Elemento raiz a monitorar (normalmente document.body)
 * @param {object} options Opções de configuração do monitor
 * @param {number} [options.timeoutMs=1800000] Timeout defensivo máximo (30 min)
 * @param {number} [options.debounceMs=3000] Intervalo de inatividade de mutação após sumiço do botão stop
 * @param {number} [options.heartbeatIntervalMs=15000] Intervalo de heartbeat para o Service Worker
 * @param {number} [options.checkIntervalMs=500] Intervalo de checagem defensiva via polling
 * @param {Function} [options.onHeartbeat] Callback para disparo de batimento cardíaco
 * @returns {Promise<{ completed: boolean, elapsedMs: number }>}
 */
export function watchResearchCompletion(container, options = {}) {
  const timeoutMs = options.timeoutMs ?? 1800000;
  const debounceMs = options.debounceMs ?? 3000;
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? 15000;
  const checkIntervalMs = options.checkIntervalMs ?? 500;
  const onHeartbeat = options.onHeartbeat || null;

  return new Promise((resolve, reject) => {
    if (!container) {
      return reject(new Error("CONTAINER_NOT_FOUND"));
    }

    const startTime = Date.now();
    let lastMutationTime = Date.now();
    let finished = false;

    let timeoutTimer = null;
    let heartbeatTimer = null;
    let checkTimer = null;
    let observer = null;

    let lastContentLength = -1;
    let stableContentCount = 0;

    const cleanup = () => {
      finished = true;
      if (timeoutTimer) clearTimeout(timeoutTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (checkTimer) clearInterval(checkTimer);
      if (observer) {
        try {
          observer.disconnect();
        } catch {
          // Ignora caso já esteja desconectado
        }
      }
    };

    const checkState = () => {
      if (finished) return;

      // 1. Checa por limite atingido na página
      const limitInfo = detectLimitReachedInDOM(container);
      if (limitInfo) {
        cleanup();
        return reject(new Error(`${LIMIT_REACHED_ERROR_CODE}: ${limitInfo.message}`));
      }

      // 2. Checa por erro explícito na página
      const errorEl = detectErrorInDOM(container);
      if (errorEl) {
        const errorText = errorEl.textContent?.trim() || "Erro desconhecido no DOM do Gemini";
        cleanup();
        return reject(new Error(`RESEARCH_FAILED: ${errorText}`));
      }

      // 2. Checa estado de geração ativa e botões de finalização
      const active = isGenerationActive(container);
      const ready = hasResponseCompleted(container);
      const currentText = getLatestModelResponseText(container);
      const currentLength = currentText.length;
      const now = Date.now();
      const timeSinceLastMutation = now - lastMutationTime;

      // Acompanha estabilidade do conteúdo do modelo
      if (currentLength > 0 && currentLength === lastContentLength) {
        stableContentCount++;
      } else {
        stableContentCount = 0;
      }
      lastContentLength = currentLength;

      const requiredChecks = Math.max(2, Math.ceil(debounceMs / checkIntervalMs));

      // Critério A: Geração não ativa + debounce de mutações
      if (!active && timeSinceLastMutation >= debounceMs) {
        cleanup();
        return resolve({
          completed: true,
          elapsedMs: now - startTime
        });
      }

      // Critério B: Geração não ativa + conteúdo estável por vários ciclos
      if (!active && currentLength > 0 && stableContentCount >= requiredChecks) {
        cleanup();
        return resolve({
          completed: true,
          elapsedMs: now - startTime
        });
      }

      // Critério C: Ações de resposta / botão Enviar presentes + sem Stop visível + conteúdo com tamanho mínimo
      if (ready && !active && currentLength > 0 && stableContentCount >= 2) {
        cleanup();
        return resolve({
          completed: true,
          elapsedMs: now - startTime
        });
      }
    };

    // Observer para capturar mutações e atualizar o timestamp da última mutação
    const MutationObserverClass = typeof MutationObserver !== "undefined"
      ? MutationObserver
      : globalThis.MutationObserver;

    if (MutationObserverClass) {
      try {
        observer = new MutationObserverClass((mutations) => {
          if (!finished) {
            lastMutationTime = Date.now();
          }
        });

        observer.observe(container, {
          childList: true,
          subtree: true,
          characterData: true
        });
      } catch (err) {
        console.warn("[Bridge Monitor] Não foi possível registrar MutationObserver:", err);
      }
    }

    // Timer de Heartbeat periódico
    if (heartbeatIntervalMs > 0 && typeof onHeartbeat === "function") {
      heartbeatTimer = setInterval(() => {
        if (!finished) {
          try {
            onHeartbeat({ elapsedMs: Date.now() - startTime });
          } catch (err) {
            console.error("[Bridge Monitor] Erro no callback de heartbeat:", err);
          }
        }
      }, heartbeatIntervalMs);
    }

    // Polling defensivo de checagem de estado
    checkTimer = setInterval(checkState, checkIntervalMs);

    // Timeout defensivo
    timeoutTimer = setTimeout(() => {
      if (!finished) {
        cleanup();
        reject(new Error("RESEARCH_TIMEOUT"));
      }
    }, timeoutMs);

    // Avaliação inicial imediata
    checkState();
  });
}
