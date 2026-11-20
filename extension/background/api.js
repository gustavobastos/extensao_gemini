/**
 * Cliente de API HTTP para comunicação com o backend FastAPI local.
 * Implementa controle de timeout com AbortController e retries defensivos com backoff exponencial.
 */
import {
  API_BASE_URL,
  HTTP_TIMEOUT_MS,
  API_MAX_RETRIES,
  API_RETRY_DELAY_MS
} from "./config.js";

/**
 * Realiza fetch com timeout defensivo via AbortController.
 * @param {string} url 
 * @param {object} options 
 * @param {number} timeoutMs 
 * @returns {Promise<Response>}
 */
export async function fetchWithTimeout(url, options = {}, timeoutMs = HTTP_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Realiza requisição com política de retries defensivos e backoff exponencial.
 * @param {string} url
 * @param {object} options
 * @param {number} [maxRetries=API_MAX_RETRIES]
 * @param {number} [delayMs=API_RETRY_DELAY_MS]
 * @returns {Promise<Response>}
 */
export async function fetchWithRetry(url, options = {}, maxRetries = API_MAX_RETRIES, delayMs = API_RETRY_DELAY_MS) {
  let attempt = 0;
  let lastError = null;

  while (attempt <= maxRetries) {
    try {
      const response = await fetchWithTimeout(url, options);
      if (response && response.status >= 500 && attempt < maxRetries) {
        throw new Error(`HTTP_${response.status}`);
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt >= maxRetries) {
        break;
      }
      const backoff = delayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, backoff));
      attempt++;
    }
  }

  throw lastError || new Error(`Falha de rede em ${url} após ${maxRetries} tentativas`);
}

/**
 * Consulta a próxima tarefa pendente na fila do backend local.
 * @returns {Promise<object|null>} Retorna {id, prompt, status} ou null se sem tarefas/erro.
 */
export async function fetchNextTask() {
  const url = `${API_BASE_URL}/proxima-tarefa`;
  try {
    const res = await fetchWithTimeout(url, {
      method: "GET",
      headers: { "Accept": "application/json" }
    });

    if (res.status === 204) {
      return null;
    }

    if (res.status === 200) {
      const data = await res.json();
      const task = (data && data.tarefa !== undefined) ? data.tarefa : data;
      if (!task || !task.id) {
        return null;
      }
      return task;
    }

    console.warn(`[Bridge API] /proxima-tarefa retornou status inesperado: ${res.status}`);
    return null;
  } catch (err) {
    console.info(`[Bridge API] Backend offline/unreachable: ${err.message}`);
    return null;
  }
}

/**
 * Notifica o backend sobre falha na execução de uma tarefa.
 * Utiliza retries para garantir entrega mesmo em oscilações transitórias de rede.
 * @param {string} taskId ID da tarefa
 * @param {string} errorType Código/tipo do erro
 * @param {string} errorMessage Mensagem descritiva da falha
 * @returns {Promise<boolean>} true se notificado com sucesso, false caso contrário
 */
export async function reportTaskFailure(taskId, errorType, errorMessage) {
  const url = `${API_BASE_URL}/falha-tarefa`;
  try {
    const res = await fetchWithRetry(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: taskId,
        erro: errorType,
        codigo: errorType
      })
    });

    if (res.ok) {
      return true;
    }
    const errText = typeof res.text === "function" ? await res.text().catch(() => "") : "";
    console.warn(`[Bridge API] /falha-tarefa retornou status: ${res.status} - ${errText}`);
    return false;
  } catch (err) {
    console.info(`[Bridge API] Erro ao reportar falha da tarefa ${taskId}: ${err.message}`);
    return false;
  }
}

/**
 * Notifica o backend sobre a conclusão com sucesso de uma tarefa.
 * Utiliza retries defensivos para garantir que o relatório não seja perdido por instabilidade de rede.
 * @param {string} taskId ID da tarefa
 * @param {string} markdown Conteúdo Markdown do relatório extraído
 * @param {Array<object>} fontes Lista de fontes citadas no relatório
 * @returns {Promise<boolean>} true se notificado com sucesso, false caso contrário
 */
export async function completeTask(taskId, markdown, fontes = []) {
  const url = `${API_BASE_URL}/concluir-tarefa`;
  try {
    const res = await fetchWithRetry(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: taskId,
        markdown_relatorio: markdown,
        fontes: fontes
      })
    });

    if (res.ok) {
      return true;
    }
    const errBody = typeof res.text === "function" ? await res.text().catch(() => "") : "";
    console.error(`[Bridge API] /concluir-tarefa retornou status ${res.status}: ${errBody}`);
    return false;
  } catch (err) {
    console.error(`[Bridge API] Erro ao concluir tarefa ${taskId}: ${err.message}`);
    return false;
  }
}
