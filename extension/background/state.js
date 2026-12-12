/**
 * Gerenciador assíncrono de persistência no chrome.storage.local.
 * Permite que o Service Worker mantenha estado mesmo após suspensão pelo navegador.
 */

export const DEFAULT_STATE = {
  activeTaskId: null,
  activeTabId: null,
  activePrompt: null,
  status: "IDLE",
  lastHeartbeatAt: null,
  dispatchedTaskIds: []
};

/**
 * Obtém o estado atual persistido no chrome.storage.local.
 * @param {string|string[]|null} keys Chave ou array de chaves a recuperar. Se null, retorna estado completo mesclado com defaults.
 * @returns {Promise<object>} Objeto contendo o estado.
 */
export async function getState(keys = null) {
  return new Promise((resolve, reject) => {
    try {
      chrome.storage.local.get(keys, (items) => {
        if (chrome.runtime?.lastError) {
          return reject(chrome.runtime.lastError);
        }
        if (!keys) {
          resolve({ ...DEFAULT_STATE, ...(items || {}) });
        } else if (typeof keys === "string") {
          const val = items && items[keys] !== undefined ? items[keys] : (DEFAULT_STATE[keys] ?? null);
          resolve({ [keys]: val });
        } else if (Array.isArray(keys)) {
          const result = {};
          for (const k of keys) {
            result[k] = items && items[k] !== undefined ? items[k] : (DEFAULT_STATE[k] ?? null);
          }
          resolve(result);
        } else {
          resolve({ ...DEFAULT_STATE, ...(items || {}) });
        }
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Mescla e persiste dados no chrome.storage.local.
 * @param {object} partialState Estado a ser mesclado.
 * @returns {Promise<void>}
 */
export async function setState(partialState) {
  if (!partialState || typeof partialState !== "object") {
    throw new Error("partialState deve ser um objeto válido.");
  }
  return new Promise((resolve, reject) => {
    try {
      chrome.storage.local.set(partialState, () => {
        if (chrome.runtime?.lastError) {
          return reject(chrome.runtime.lastError);
        }
        resolve();
      });
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Limpa o estado da tarefa ativa, redefinindo para o padrão IDLE sem apagar configurações gerais.
 * @returns {Promise<void>}
 */
export async function clearActiveTaskState() {
  return setState({
    activeTaskId: null,
    activeTabId: null,
    activePrompt: null,
    status: "IDLE",
    startedAt: null,
    lastHeartbeatAt: null
  });
}
