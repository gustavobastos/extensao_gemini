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

/**
 * Verifica se há elementos que indiquem geração ativa de resposta no contêiner.
 * @param {object} container Elemento raiz de busca
 * @returns {boolean}
 */
export function isGenerationActive(container) {
  if (!container || !container.querySelector) return false;

  for (const sel of STOP_BUTTON_SELECTORS) {
    const btn = container.querySelector(sel);
    if (btn && !btn.disabled) return true;
  }

  for (const sel of GENERATING_SELECTORS) {
    const indicator = container.querySelector(sel);
    if (indicator) return true;
  }

  return false;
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

      // 1. Checa por erro explícito na página
      const errorEl = detectErrorInDOM(container);
      if (errorEl) {
        const errorText = errorEl.textContent?.trim() || "Erro desconhecido no DOM do Gemini";
        cleanup();
        return reject(new Error(`RESEARCH_FAILED: ${errorText}`));
      }

      // 2. Checa se ainda há geração ativa
      const active = isGenerationActive(container);
      const now = Date.now();
      const timeSinceLastMutation = now - lastMutationTime;

      // Se a geração não está ativa e decorreu o tempo de debounce de mutação
      if (!active && timeSinceLastMutation >= debounceMs) {
        cleanup();
        return resolve({
          completed: true,
          elapsedMs: now - startTime
        });
      }

      // 3. Checa conteúdo atual da resposta mais recente
      const currentContentEl = container.querySelector
        ? container.querySelector("message-content, .markdown, .model-response-text, model-response")
        : null;
      const currentLength = (currentContentEl?.innerText || currentContentEl?.textContent || "").trim().length;

      // Acompanha estabilidade de tamanho de texto para o caso de MutationObserver ser inundado por ruído fora da resposta
      if (!active && currentLength > 0 && currentLength === lastContentLength) {
        stableContentCount++;
        const requiredChecks = Math.max(2, Math.ceil(debounceMs / checkIntervalMs));
        if (stableContentCount >= requiredChecks) {
          cleanup();
          return resolve({
            completed: true,
            elapsedMs: now - startTime
          });
        }
      } else {
        stableContentCount = 0;
      }

      lastContentLength = currentLength;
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
