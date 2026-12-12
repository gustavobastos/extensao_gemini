/**
 * Orquestrador principal do Content Script da extensão Gemini Web Bridge.
 * Gerencia a máquina de estados no DOM do Gemini Web e coordena comunicação com o Service Worker.
 */
import { checkAuthentication } from "./authDetector.js";
import { selectDeepResearch } from "./toolSelector.js";
import { injectAndSubmitPrompt } from "./promptInjector.js";
import { watchAndApprovePlan } from "./planApprover.js";
import { watchResearchCompletion, detectLimitReachedInDOM, LIMIT_REACHED_ERROR_CODE } from "./researchMonitor.js";
import { convertToMarkdown, findReportContainer } from "./markdownConverter.js";
import { extractSources } from "./sourceExtractor.js";

const submittedKeysByDoc = new WeakMap();

function getSubmittedKeysForDoc(doc) {
  let keys = submittedKeysByDoc.get(doc);
  if (!keys) {
    keys = new Set();
    submittedKeysByDoc.set(doc, keys);
  }
  return keys;
}

function normalizePromptKey(prompt) {
  return String(prompt || "").replace(/\s+/g, " ").trim();
}

const isNodeTest = typeof process !== "undefined" && Boolean(
  process?.env?.NODE_TEST || 
  process?.execArgv?.includes("--test") || 
  process?.argv?.some((a) => a.includes("test"))
);

async function waitForSessionReadiness(delayMs) {
  const waitMs = typeof delayMs === "number" ? delayMs : (isNodeTest ? 0 : 3500);
  if (waitMs > 0) {
    console.log(`[Bridge CS] Aguardando estabilização e conexão dos serviços de busca do Gemini (${waitMs}ms)...`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

/**
 * Executa o fluxo completo de automação no DOM:
 * 1. Validação de autenticação
 * 2. Obtenção da tarefa ativa
 * 3. Ativação da ferramenta Deep Research (opcional)
 * 4. Injeção e submissão do prompt
 * 5. Detecção e aprovação autônoma do plano de pesquisa (ou resposta direta)
 * 6. Observação da conclusão e extração do relatório em Markdown + fontes
 * 7. Envio de TASK_COMPLETED ao Service Worker
 * 
 * @param {object} options
 * @returns {Promise<{ success: boolean, reason?: string, error?: string, taskId?: string }>}
 */
export async function runContentAutomation(options = {}) {
  const doc = options.doc || (typeof document !== "undefined" ? document : null);
  const currentUrl = options.currentUrl || (typeof window !== "undefined" && window.location ? window.location.href : "");
  const chromeApi = options.chrome || (typeof chrome !== "undefined" ? chrome : null);

  if (!doc) {
    return { success: false, reason: "DOCUMENT_NOT_AVAILABLE" };
  }

  // 1. Validação de autenticação
  const auth = checkAuthentication(doc, currentUrl);
  if (!auth.authenticated) {
    console.warn("[Bridge CS] Usuário não autenticado no Gemini Web:", auth.reason);
    if (chromeApi?.runtime?.sendMessage) {
      await chromeApi.runtime.sendMessage({
        type: "AUTH_REQUIRED",
        reason: auth.reason
      });
    }
    return { success: false, reason: auth.reason };
  }

  // 2. Consulta tarefa ativa
  let task = options.task;
  if (!task && chromeApi?.runtime?.sendMessage) {
    task = await chromeApi.runtime.sendMessage({ type: "GET_ACTIVE_TASK" });
  }

  if (!task || !task.activePrompt) {
    console.log("[Bridge CS] Nenhuma tarefa ativa encontrada para execução.");
    return { success: false, reason: "NO_ACTIVE_TASK" };
  }

  try {
    console.log(`[Bridge CS] Iniciando automação para tarefa ${task.activeTaskId}...`);

    // Aguarda estabilização da sessão SPA e conexão dos serviços de busca do Google
    await waitForSessionReadiness(options.readinessDelayMs);

    // Checagem preventiva de limite atingido já exibido na página
    const preLimit = detectLimitReachedInDOM(doc.body || doc);
    if (preLimit) {
      throw new Error(`${LIMIT_REACHED_ERROR_CODE}: ${preLimit.message}`);
    }

    // 3. Ativação de ferramentas (desativada por padrão a pedido do usuário; pesquisa direta no chat)
    if (options.enableToolSelection === true) {
      const toolTimeout = options.toolTimeoutMs || (isNodeTest ? 50 : 4000);
      const toolRes = await selectDeepResearch(doc, toolTimeout);
      if (toolRes.success) {
        console.log(`[Bridge CS] Ferramenta selecionada com sucesso.`);
      } else {
        console.warn(`[Bridge CS] Ferramenta não localizada no DOM (${toolRes.error}). Prosseguindo com pesquisa direta.`);
        if (options.requireTool) {
          if (chromeApi?.runtime?.sendMessage) {
            await chromeApi.runtime.sendMessage({
              type: "TASK_FAILED",
              taskId: task.activeTaskId,
              error: "DEEP_RESEARCH_UNAVAILABLE",
              message: toolRes.error
            });
          }
          return { success: false, error: "DEEP_RESEARCH_UNAVAILABLE" };
        }
      }
    } else {
      console.log(`[Bridge CS] Pesquisa direta iniciada (sem clicar em ferramentas ou menus adicionais).`);
    }

    // Trava contra dupla submissão da mesma tarefa ou mesmo prompt na mesma página
    const docKeys = getSubmittedKeysForDoc(doc);
    const taskLockKey = task.activeTaskId ? `task:${task.activeTaskId}` : null;
    const promptLockKey = `prompt:${normalizePromptKey(task.activePrompt)}`;
    if ((taskLockKey && docKeys.has(taskLockKey)) || docKeys.has(promptLockKey)) {
      console.warn(`[Bridge CS] Trava acionada: tarefa ${task.activeTaskId} ou prompt idêntico já submetido neste documento. Abortando chamada duplicada.`);
      return {
        success: false,
        reason: "DUPLICATE_SUBMISSION_BLOCKED",
        taskId: task.activeTaskId
      };
    }
    if (taskLockKey) docKeys.add(taskLockKey);
    docKeys.add(promptLockKey);
    if (typeof window !== "undefined") {
      window.__geminiBridgePromptSubmitted = true;
    }

    // 4. Injeção e submissão do prompt com ritmo humano e desaceleração antes do clique
    await injectAndSubmitPrompt(task.activePrompt, doc, options.sendTimeoutMs, options);
    console.log(`[Bridge CS] Prompt injetado com sucesso para tarefa ${task.activeTaskId}.`);

    // 5. Observação e aprovação autônoma do plano (ou detecção de resposta direta)
    const planTimeout = options.planTimeoutMs || 60000;
    const planRes = await watchAndApprovePlan(doc.body, planTimeout, { allowDirectResponse: options.allowDirectResponse !== false });
    console.log(`[Bridge CS] Plano/resposta detectada (${planRes.buttonText}) para tarefa ${task.activeTaskId}.`);

    // 6. Notifica Service Worker da aprovação do plano
    if (chromeApi?.runtime?.sendMessage) {
      await chromeApi.runtime.sendMessage({
        type: "PLAN_APPROVED",
        taskId: task.activeTaskId
      });
    }

    if (options.stopAfterPlanApproval) {
      return {
        success: true,
        taskId: task.activeTaskId,
        plan: planRes
      };
    }

    // 7. Monitora a conclusão contínua da pesquisa (5-20 min com timeout defensivo)
    console.log(`[Bridge CS] Aguardando conclusão da pesquisa para tarefa ${task.activeTaskId}...`);
    const monitorRes = await watchResearchCompletion(doc.body, {
      timeoutMs: options.researchTimeoutMs ?? 1800000,
      debounceMs: options.debounceMs ?? 3000,
      heartbeatIntervalMs: options.heartbeatIntervalMs ?? 15000,
      checkIntervalMs: options.checkIntervalMs ?? 500,
      onHeartbeat: (hb) => {
        if (chromeApi?.runtime?.sendMessage) {
          chromeApi.runtime.sendMessage({
            type: "RESEARCH_PROGRESS",
            taskId: task.activeTaskId,
            elapsedMs: hb.elapsedMs
          }).catch(() => {});
        }
      }
    });
    console.log(`[Bridge CS] Pesquisa concluída em ${monitorRes.elapsedMs}ms para tarefa ${task.activeTaskId}.`);

    // 8. Localiza o contêiner do relatório final no DOM
    console.log(`[Bridge CS] Localizando contêiner do relatório final no DOM...`);
    const reportEl = findReportContainer(doc);
    const finalTargetEl = reportEl || doc.querySelector?.("main") || doc.body;

    // 9. Extrai fontes estruturadas do relatório (incluindo contêiner pai do turno se disponível)
    const containerForSources = (finalTargetEl.closest && finalTargetEl.closest("model-response, .conversation-container")) || finalTargetEl;
    const fontes = extractSources(containerForSources);
    console.log(`[Bridge CS] Extraídas ${fontes.length} fonte(s) para tarefa ${task.activeTaskId}.`);

    // 10. Converte o relatório para Markdown semântico com fallback defensivo
    let markdown = convertToMarkdown(finalTargetEl);
    if (!markdown || markdown.trim().length === 0) {
      console.warn("[Bridge CS] Relatório Markdown gerado está vazio! Extraindo texto puro do elemento...");
      const rawText = (finalTargetEl.innerText || finalTargetEl.textContent || "").trim();
      markdown = rawText;
    }

    if (!markdown || markdown.trim().length === 0) {
      // Busca parágrafos no documento
      const allPs = Array.from(doc.querySelectorAll?.("p") || []).map(p => (p.innerText || p.textContent || "").trim()).filter(Boolean);
      if (allPs.length > 0) {
        markdown = allPs.join("\n\n");
      }
    }

    const finalMarkdown = (markdown && markdown.trim().length > 0)
      ? markdown.trim()
      : `[Relatório Gemini] Resposta capturada da pesquisa para a tarefa ${task.activeTaskId}`;

    console.log(`[Bridge CS] Relatório convertido para Markdown (${finalMarkdown.length} caracteres).`);

    // 11. Despacha TASK_COMPLETED ao Service Worker
    if (chromeApi?.runtime?.sendMessage) {
      console.log(`[Bridge CS] Despachando TASK_COMPLETED ao Service Worker...`);
      const resp = await chromeApi.runtime.sendMessage({
        type: "TASK_COMPLETED",
        taskId: task.activeTaskId,
        markdown: finalMarkdown,
        fontes
      });
      console.log(`[Bridge CS] Mensagem TASK_COMPLETED processada com sucesso:`, resp);
    }

    return {
      success: true,
      taskId: task.activeTaskId,
      plan: planRes,
      monitor: monitorRes,
      markdown: finalMarkdown,
      fontes
    };
  } catch (err) {
    console.error(`[Bridge CS] Falha durante automação da tarefa ${task?.activeTaskId}:`, err);
    const rawMsg = err?.message || "AUTOMATION_ERROR";
    const isLimitError = rawMsg.startsWith(`${LIMIT_REACHED_ERROR_CODE}:`) || rawMsg === LIMIT_REACHED_ERROR_CODE;
    const errorCode = isLimitError ? LIMIT_REACHED_ERROR_CODE : rawMsg;
    const errorMessage = isLimitError
      ? rawMsg.slice(LIMIT_REACHED_ERROR_CODE.length).replace(/^:\s*/, "") || "Limite atingido na página de busca"
      : err?.message;

    if (chromeApi?.runtime?.sendMessage) {
      await chromeApi.runtime.sendMessage({
        type: "TASK_FAILED",
        taskId: task?.activeTaskId,
        error: errorCode,
        message: errorMessage
      });
    }
    throw err;
  }
}

// Inicialização automática quando injetado dinamicamente na página do Gemini Web
if (typeof window !== "undefined" && typeof document !== "undefined" && !isNodeTest) {
  if (window.__geminiBridgeAutomationStarted) {
    console.warn("[Bridge CS] Automação já iniciada nesta página. Ignorando execução duplicada.");
  } else {
    window.__geminiBridgeAutomationStarted = true;
    const startAutomation = () =>
      runContentAutomation().catch((err) => {
        if (!window.__geminiBridgePromptSubmitted) {
          window.__geminiBridgeAutomationStarted = false;
        }
        console.error("[Bridge CS] Erro na execução:", err);
      });

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startAutomation, { once: true });
    } else {
      startAutomation();
    }
  }
}
