/**
 * Gerenciador do ciclo de vida das abas da extensão.
 * Controla abertura em background, verificação e fechamento de abas do Gemini.
 */
import { GEMINI_URL } from "./config.js";

/**
 * Conjunto de IDs de abas fechadas programaticamente pelo Service Worker.
 * Impede que o listener chrome.tabs.onRemoved trate o fechamento normal como TAB_CLOSED_PREMATURELY.
 */
export const intentionalCloseTabIds = new Set();

/**
 * Registra que uma aba foi fechada intencionalmente.
 * @param {number} tabId ID da aba
 * @returns {boolean} true se a aba estava registrada como fechamento intencional
 */
export function isTabClosedIntentionally(tabId) {
  if (intentionalCloseTabIds.has(tabId)) {
    intentionalCloseTabIds.delete(tabId);
    return true;
  }
  return false;
}

/**
 * Abre a interface do Gemini Web em primeiro plano para garantir visibilidade e acesso a ferramentas web.
 * @param {string} url URL a abrir (padrão GEMINI_URL)
 * @param {boolean} active Se a aba deve ser criada com foco (padrão true para evitar throttling)
 * @returns {Promise<chrome.tabs.Tab>} Objeto da aba criada
 */
export async function openGeminiTab(url = GEMINI_URL, active = true) {
  return new Promise((resolve, reject) => {
    try {
      chrome.tabs.create(
        {
          url: url,
          active: active
        },
        (tab) => {
          if (chrome.runtime?.lastError) {
            return reject(chrome.runtime.lastError);
          }
          resolve(tab);
        }
      );
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Fecha a aba especificada com tratamento seguro contra abas já encerradas
 * e marca o encerramento como intencional para evitar falsos positivos de fechamento prematuro.
 * @param {number} tabId ID da aba a fechar
 * @returns {Promise<boolean>} true se fechada, false se erro ou inexistente
 */
export async function closeGeminiTab(tabId) {
  if (!tabId && tabId !== 0) return false;
  intentionalCloseTabIds.add(tabId);

  return new Promise((resolve) => {
    try {
      chrome.tabs.remove(tabId, () => {
        if (chrome.runtime?.lastError) {
          intentionalCloseTabIds.delete(tabId);
          resolve(false);
        } else {
          resolve(true);
        }
      });
    } catch {
      intentionalCloseTabIds.delete(tabId);
      resolve(false);
    }
  });
}

/**
 * Verifica se uma aba ainda está aberta e acessível no navegador.
 * @param {number} tabId ID da aba
 * @returns {Promise<boolean>} true se a aba existir, false caso contrário
 */
export async function isTabOpen(tabId) {
  if (!tabId && tabId !== 0) return false;

  return new Promise((resolve) => {
    try {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime?.lastError || !tab) {
          resolve(false);
        } else {
          resolve(true);
        }
      });
    } catch {
      resolve(false);
    }
  });
}
