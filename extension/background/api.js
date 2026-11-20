/**
 * Cliente de API HTTP para comunicação com o backend FastAPI local.
 */
import { API_BASE_URL, HTTP_TIMEOUT_MS } from "./config.js";

/**
 * Realiza fetch com timeout defensivo via AbortController.
 * @param {string} url 
 * @param {object} options 
 * @param {number} timeoutMs 
 * @returns {Promise<Response>}
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = HTTP_TIMEOUT_MS) {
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
      if (!data || !data.id) {
        return null;
      }
      return data;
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
 * @param {string} taskId ID da tarefa
 * @param {string} errorType Código/tipo do erro
 * @param {string} errorMessage Mensagem descritiva da falha
 * @returns {Promise<boolean>} true se notificado com sucesso, false caso contrário
 */
export async function reportTaskFailure(taskId, errorType, errorMessage) {
  const url = `${API_BASE_URL}/falha-tarefa`;
  try {
    const res = await fetchWithTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_id: taskId,
        erro: errorType,
        mensagem: errorMessage
      })
    });

    if (res.ok) {
      return true;
    }
    console.warn(`[Bridge API] /falha-tarefa retornou status: ${res.status}`);
    return false;
  } catch (err) {
    console.info(`[Bridge API] Erro ao reportar falha da tarefa ${taskId}: ${err.message}`);
    return false;
  }
}

/**
 * Notifica o backend sobre a conclusão com sucesso de uma tarefa.
 * @param {string} taskId ID da tarefa
 * @param {string} markdown Conteúdo Markdown do relatório extraído
 * @param {Array<object>} fontes Lista de fontes citadas no relatório
 * @returns {Promise<boolean>} true se notificado com sucesso, false caso contrário
 */
export async function completeTask(taskId, markdown, fontes = []) {
  const url = `${API_BASE_URL}/concluir-tarefa`;
  try {
    const res = await fetchWithTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_id: taskId,
        markdown_relatorio: markdown,
        fontes: fontes
      })
    });

    if (res.ok) {
      return true;
    }
    console.warn(`[Bridge API] /concluir-tarefa retornou status: ${res.status}`);
    return false;
  } catch (err) {
    console.info(`[Bridge API] Erro ao concluir tarefa ${taskId}: ${err.message}`);
    return false;
  }
}
