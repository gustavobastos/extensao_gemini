/**
 * Gerenciador do ciclo de vida das abas da extensão.
 * Controla abertura em background, verificação e fechamento de abas do Gemini.
 */
import { GEMINI_URL } from "./config.js";

/**
 * Abre a interface do Gemini Web em background (sem roubar foco).
 * @param {string} url URL a abrir (padrão GEMINI_URL)
 * @returns {Promise<chrome.tabs.Tab>} Objeto da aba criada
 */
export async function openGeminiTab(url = GEMINI_URL) {
  return new Promise((resolve, reject) => {
    try {
      chrome.tabs.create(
        {
          url: url,
          active: false // Essencial para não roubar o foco do usuário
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
 * Fecha a aba especificada com tratamento seguro contra abas já encerradas.
 * @param {number} tabId ID da aba a fechar
 * @returns {Promise<boolean>} true se fechada, false se erro ou inexistente
 */
export async function closeGeminiTab(tabId) {
  if (!tabId && tabId !== 0) return false;

  return new Promise((resolve) => {
    try {
      chrome.tabs.remove(tabId, () => {
        if (chrome.runtime?.lastError) {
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
