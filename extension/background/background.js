/**
 * Service Worker principal da Extensão Chrome Manifest V3.
 * Orquestra o ciclo de polling via chrome.alarms, comunicação com o backend e ciclo de vida de abas.
 */
import {
  ALARM_NAME,
  POLL_INTERVAL_MINUTES,
  MAX_TASK_DURATION_MS,
  HEARTBEAT_TIMEOUT_MS
} from "./config.js";
import { getState, setState, clearActiveTaskState } from "./state.js";
import { fetchNextTask, reportTaskFailure, completeTask } from "./api.js";
import { openGeminiTab, closeGeminiTab, isTabOpen, isTabClosedIntentionally } from "./tabManager.js";

const MAX_DISPATCHED_HISTORY = 100;

let isPolling = false;
let taskClaimLock = Promise.resolve();

function appendDispatchedTaskId(existingIds, taskId) {
  const list = Array.isArray(existingIds) ? existingIds.filter((id) => id !== taskId) : [];
  list.push(taskId);
  return list.slice(-MAX_DISPATCHED_HISTORY);
}

/**
 * Trata o evento de alarme para consultar novas tarefas na fila do backend local
 * e atua como watchdog para timeouts globais e heartbeats perdidos (REL-01).
 */
export async function handlePollTick() {
  if (isPolling) {
    console.log("[Bridge SW] Polling já em andamento. Ignorando tick concorrente.");
    return;
  }
  isPolling = true;
  try {
    const state = await getState();

    // Verifica se já existe uma tarefa em processamento
    if (state.activeTaskId) {
      const now = Date.now();

      // 1. Watchdog: Timeout global da tarefa (MAX_TASK_DURATION_MS)
      if (state.startedAt && now - state.startedAt > MAX_TASK_DURATION_MS) {
        console.warn(`[Bridge SW] Watchdog: Tarefa ${state.activeTaskId} excedeu tempo limite máximo (${MAX_TASK_DURATION_MS}ms). Abortando.`);
        await reportTaskFailure(
          state.activeTaskId,
          "TASK_TIMEOUT",
          `Tempo limite total de execução (${MAX_TASK_DURATION_MS}ms) excedido`
        );
        if (state.activeTabId) {
          await closeGeminiTab(state.activeTabId);
        }
        await clearActiveTaskState();
        return;
      }

      // 2. Watchdog: Timeout de heartbeat durante pesquisa ativa (HEARTBEAT_TIMEOUT_MS)
      if (
        state.status === "RESEARCH_IN_PROGRESS" &&
        state.lastHeartbeatAt &&
        now - state.lastHeartbeatAt > HEARTBEAT_TIMEOUT_MS
      ) {
        console.warn(`[Bridge SW] Watchdog: Falta de heartbeats na tarefa ${state.activeTaskId} (> ${HEARTBEAT_TIMEOUT_MS}ms). Abortando.`);
        await reportTaskFailure(
          state.activeTaskId,
          "HEARTBEAT_TIMEOUT",
          `Ausência de heartbeats por mais de ${HEARTBEAT_TIMEOUT_MS}ms durante pesquisa ativa`
        );
        if (state.activeTabId) {
          await closeGeminiTab(state.activeTabId);
        }
        await clearActiveTaskState();
        return;
      }

      // 3. Watchdog: tarefa presa em estados iniciais (aba aberta mas prompt nunca injetado)
      const STARTUP_STATES = ["OPENING_TAB", "TAB_OPENED", "INJECTING_PROMPT"];
      const STARTUP_TIMEOUT_MS = 2 * 60 * 1000;
      const lastActivity = state.lastHeartbeatAt || state.startedAt;
      if (STARTUP_STATES.includes(state.status) && lastActivity && now - lastActivity > STARTUP_TIMEOUT_MS) {
        console.warn(`[Bridge SW] Watchdog: tarefa ${state.activeTaskId} presa em ${state.status}. Abortando.`);
        await reportTaskFailure(state.activeTaskId, "STARTUP_TIMEOUT", `Tarefa presa em ${state.status} sem iniciar a pesquisa`);
        if (state.activeTabId) {
          await closeGeminiTab(state.activeTabId);
        }
        await clearActiveTaskState();
        return;
      }

      if (state.activeTabId) {
        const tabStillOpen = await isTabOpen(state.activeTabId);
        if (tabStillOpen) {
          console.log(`[Bridge SW] Tarefa ${state.activeTaskId} já em andamento. Ignorando polling.`);
          return;
        }
        // Se a aba foi fechada enquanto o Service Worker estava suspenso
        console.warn(`[Bridge SW] Aba ${state.activeTabId} da tarefa ${state.activeTaskId} não está mais aberta.`);
        await handleTabRemoved(state.activeTabId);
        return;
      }

      // activeTaskId existe mas activeTabId está ausente: estado inconsistente -> reporta falha e limpa em vez de puxar outra tarefa
      console.warn(`[Bridge SW] Tarefa ativa ${state.activeTaskId} sem activeTabId válido. Limpando estado inconsistente.`);
      await reportTaskFailure(
        state.activeTaskId,
        "INVALID_ACTIVE_STATE",
        "Estado ativo inconsistente sem aba associada"
      );
      await clearActiveTaskState();
      return;
    }

    // Nenhuma tarefa em andamento, consulta a fila
    const task = await fetchNextTask();
    if (!task || !task.id) {
      return; // Fila vazia ou backend indisponível
    }

    if (Array.isArray(state.dispatchedTaskIds) && state.dispatchedTaskIds.includes(task.id)) {
      console.warn(`[Bridge SW] Trava acionada: tarefa ${task.id} já foi despachada anteriormente. Ignorando.`);
      return;
    }

    console.log(`[Bridge SW] Tarefa recebida: ${task.id}. Abrindo aba do Gemini...`);

    const now = Date.now();
    try {
      await setState({
        activeTaskId: task.id,
        activePrompt: task.prompt,
        activeTabId: null,
        status: "OPENING_TAB",
        startedAt: now,
        lastHeartbeatAt: now
      });

      const tab = await openGeminiTab();
      await setState({
        activeTaskId: task.id,
        activePrompt: task.prompt,
        activeTabId: tab.id,
        status: "TAB_OPENED",
        startedAt: now,
        lastHeartbeatAt: Date.now()
      });
      console.log(`[Bridge SW] Aba aberta (tabId: ${tab.id}) para tarefa ${task.id}.`);
    } catch (err) {
      console.error(`[Bridge SW] Falha ao abrir aba para tarefa ${task.id}:`, err);
      await reportTaskFailure(task.id, "TAB_CREATION_FAILED", `Falha ao criar aba: ${err.message}`);
      await clearActiveTaskState();
    }
  } finally {
    isPolling = false;
  }
}

/**
 * Trata o fechamento de uma aba no navegador.
 * Se for a aba ativa da pesquisa, notifica falha ao backend e reseta o estado.
 * @param {number} closedTabId ID da aba fechada
 */
export async function handleTabRemoved(closedTabId) {
  // Ignora encerramentos deliberados realizados pelo Service Worker
  if (isTabClosedIntentionally(closedTabId)) {
    console.log(`[Bridge SW] Aba ${closedTabId} fechada deliberadamente pelo Service Worker. Ignorando onRemoved.`);
    return;
  }

  const state = await getState();
  if (state.activeTabId && state.activeTabId === closedTabId) {
    console.warn(`[Bridge SW] Aba da tarefa ${state.activeTaskId} foi fechada prematuramente!`);
    await reportTaskFailure(
      state.activeTaskId,
      "TAB_CLOSED_PREMATURELY",
      "A aba do Gemini foi encerrada antes da conclusão da pesquisa."
    );
    await clearActiveTaskState();
  }
}

/**
 * Trata atualizações de navegação em abas via chrome.tabs.onUpdated.
 * Intercepta redirecionamentos para accounts.google.com na aba da tarefa ativa (REL-02).
 * @param {number} tabId ID da aba atualizada
 * @param {object} changeInfo Alterações de status/URL da aba
 * @param {object} tab Objeto com estado completo da aba
 */
export async function handleTabUpdated(tabId, changeInfo, tab) {
  const state = await getState();
  if (!state.activeTaskId || state.activeTabId !== tabId) {
    return;
  }

  const targetUrl = changeInfo?.url || tab?.url || "";
  if (targetUrl.includes("accounts.google.com")) {
    console.warn(`[Bridge SW] Redirecionamento para login do Google detectado na aba ${tabId} da tarefa ${state.activeTaskId}!`);
    await reportTaskFailure(
      state.activeTaskId,
      "AUTH_REQUIRED",
      "Redirecionamento para tela de login do Google detectado"
    );
    await closeGeminiTab(tabId);
    await clearActiveTaskState();
  }
}

/**
 * Registra o alarme de polling quando a extensão é instalada ou atualizada.
 */
export async function initExtension() {
  console.log("[Bridge SW] Registrando ciclo de polling com chrome.alarms...");
  await chrome.alarms.clear(ALARM_NAME);
  chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: POLL_INTERVAL_MINUTES
  });
  console.log(`[Bridge SW] Alarme '${ALARM_NAME}' agendado a cada ${POLL_INTERVAL_MINUTES} minutos.`);
}

/**
 * Trata mensagens enviadas pelo Content Script via chrome.runtime.sendMessage.
 * Coordena mudanças de estado e reporte de falhas.
 * @param {object} message
 * @param {object} sender
 * @returns {Promise<any>}
 */
export async function handleRuntimeMessage(message, sender) {
  if (!message || !message.type) return undefined;

  const state = await getState();
  const senderTabId = sender?.tab?.id;
  const isUnauthorizedTab =
    senderTabId !== undefined &&
    state.activeTabId !== null &&
    senderTabId !== state.activeTabId;

  switch (message.type) {
    case "GET_ACTIVE_TASK": {
      const claimPromise = taskClaimLock.then(async () => {
        const currentState = await getState();
        const unauthorized =
          senderTabId !== undefined &&
          currentState.activeTabId !== null &&
          senderTabId !== currentState.activeTabId;

        if (unauthorized) {
          console.warn(`[Bridge SW] Ignorando GET_ACTIVE_TASK de aba não autorizada (tabId: ${senderTabId}, esperada: ${currentState.activeTabId}).`);
          return {
            activeTaskId: null,
            activePrompt: null,
            status: "IDLE"
          };
        }
        if (!currentState.activeTaskId || currentState.status !== "TAB_OPENED") {
          console.warn(`[Bridge SW] GET_ACTIVE_TASK ignorado: tarefa ${currentState.activeTaskId} já iniciada ou inexistente (status: ${currentState.status}).`);
          return {
            activeTaskId: null,
            activePrompt: null,
            status: currentState.status
          };
        }
        if (Array.isArray(currentState.dispatchedTaskIds) && currentState.dispatchedTaskIds.includes(currentState.activeTaskId)) {
          console.warn(`[Bridge SW] Trava acionada em GET_ACTIVE_TASK: tarefa ${currentState.activeTaskId} já foi entregue anteriormente.`);
          return {
            activeTaskId: null,
            activePrompt: null,
            status: currentState.status
          };
        }
        await setState({
          status: "INJECTING_PROMPT",
          dispatchedTaskIds: appendDispatchedTaskId(currentState.dispatchedTaskIds, currentState.activeTaskId)
        });
        return {
          activeTaskId: currentState.activeTaskId,
          activePrompt: currentState.activePrompt,
          status: "INJECTING_PROMPT"
        };
      });
      taskClaimLock = claimPromise.catch(() => {});
      return claimPromise;
    }

    case "AUTH_REQUIRED":
      if (isUnauthorizedTab) return { received: false, ignored: true };
      console.warn(`[Bridge SW] Falha de autenticação detectada no Gemini Web: ${message.reason}`);
      if (state.activeTaskId) {
        await reportTaskFailure(
          state.activeTaskId,
          "AUTH_REQUIRED",
          "Usuário não autenticado no Gemini Web"
        );
        if (state.activeTabId) {
          await closeGeminiTab(state.activeTabId);
        }
        await clearActiveTaskState();
      }
      return { received: true };

    case "PLAN_APPROVED":
      if (isUnauthorizedTab) return { received: false, ignored: true };
      console.log(`[Bridge SW] Plano de pesquisa aprovado automaticamente para tarefa ${message.taskId || state.activeTaskId}.`);
      await setState({
        status: "RESEARCH_IN_PROGRESS",
        lastHeartbeatAt: Date.now()
      });
      return { received: true, status: "RESEARCH_IN_PROGRESS" };

    case "RESEARCH_PROGRESS":
    case "HEARTBEAT":
      if (isUnauthorizedTab) return { received: false, ignored: true };
      console.log(`[Bridge SW] Heartbeat recebido para tarefa ${message.taskId || state.activeTaskId} (${message.elapsedMs || 0}ms).`);
      await setState({
        lastHeartbeatAt: Date.now()
      });
      return { received: true };

    case "TASK_COMPLETED": {
      if (isUnauthorizedTab) return { success: false, ignored: true };
      const taskId = message.taskId || state.activeTaskId;
      const tabToClose = state.activeTabId;
      console.log(`[Bridge SW] Tarefa ${taskId} concluída no DOM. Enviando relatório para o backend local...`);
      // Limpa estado ativo da tarefa antes de qualquer remoção de aba para evitar race conditions
      await clearActiveTaskState();

      const success = await completeTask(taskId, message.markdown, message.fontes || []);
      if (success) {
        console.log(`[Bridge SW] Relatório da tarefa ${taskId} persistido com sucesso no backend.`);
        if (tabToClose) {
          await closeGeminiTab(tabToClose);
        }
        return { success: true };
      } else {
        console.error(`[Bridge SW] Falha ao enviar relatório da tarefa ${taskId} para a API local.`);
        await reportTaskFailure(taskId, "API_DELIVERY_FAILED", "Falha ao registrar conclusão da tarefa na API");
        if (tabToClose) {
          await closeGeminiTab(tabToClose);
        }
        return { success: false, error: "API_DELIVERY_FAILED" };
      }
    }

    case "TASK_FAILED":
      if (isUnauthorizedTab) return { received: false, ignored: true };
      console.error(`[Bridge SW] Falha reportada pelo content script para tarefa ${state.activeTaskId}:`, message);
      if (state.activeTaskId) {
        await reportTaskFailure(
          state.activeTaskId,
          message.error || "AUTOMATION_ERROR",
          message.message || "Falha na automação do DOM"
        );
        if (message.error === "503_LIMIT_REACHED" && state.activeTabId) {
          await closeGeminiTab(state.activeTabId);
        }
        await clearActiveTaskState();
      }
      return { received: true };

    default:
      return undefined;
  }
}

// Configuração de listeners em tempo de execução
if (typeof chrome !== "undefined" && chrome.runtime?.onInstalled) {
  chrome.runtime.onInstalled.addListener(() => {
    initExtension().catch((err) => console.error("[Bridge SW] Erro ao inicializar extensão:", err));
  });
}

if (typeof chrome !== "undefined" && chrome.runtime?.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    initExtension().catch((err) => console.error("[Bridge SW] Erro ao inicializar extensão:", err));
  });
}

// Garante o alarme sempre que o Service Worker iniciar (ele pode ter sido perdido)
if (typeof chrome !== "undefined" && chrome.alarms?.get) {
  chrome.alarms.get(ALARM_NAME).then((a) => {
    if (!a) return initExtension();
  }).catch((err) => console.error("[Bridge SW] Erro ao verificar alarme:", err));
}

if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleRuntimeMessage(message, sender)
      .then((res) => {
        if (typeof sendResponse === "function") sendResponse(res);
      })
      .catch((err) => console.error("[Bridge SW] Erro no handler de mensagem:", err));
    return true; // Mantém o canal aberto para resposta assíncrona
  });
}

if (typeof chrome !== "undefined" && chrome.alarms?.onAlarm) {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) {
      handlePollTick().catch((err) => console.error("[Bridge SW] Erro no tick do alarme:", err));
    }
  });
}

if (typeof chrome !== "undefined" && chrome.tabs?.onRemoved) {
  chrome.tabs.onRemoved.addListener((closedTabId) => {
    handleTabRemoved(closedTabId).catch((err) => console.error("[Bridge SW] Erro no listener de aba removida:", err));
  });
}

if (typeof chrome !== "undefined" && chrome.tabs?.onUpdated) {
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    handleTabUpdated(tabId, changeInfo, tab).catch((err) => console.error("[Bridge SW] Erro no listener de aba atualizada:", err));
  });
}
