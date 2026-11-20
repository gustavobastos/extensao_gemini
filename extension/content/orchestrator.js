/**
 * Orquestrador principal do Content Script da extensão Gemini Web Bridge.
 * Gerencia a máquina de estados no DOM do Gemini Web e coordena comunicação com o Service Worker.
 */
import { checkAuthentication } from "./authDetector.js";
import { selectDeepResearch } from "./toolSelector.js";
import { injectAndSubmitPrompt } from "./promptInjector.js";
import { watchAndApprovePlan } from "./planApprover.js";
import { watchResearchCompletion } from "./researchMonitor.js";
import { convertToMarkdown, findReportContainer } from "./markdownConverter.js";
import { extractSources } from "./sourceExtractor.js";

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
 * 3. Ativação da ferramenta Deep Research
 * 4. Injeção e submissão do prompt
 * 5. Detecção e aprovação autônoma do plano de pesquisa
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

    // 3. Ativação da ferramenta Deep Research (habilitada por padrão, com fallback resiliente)
    const shouldSelectTool = options.enableToolSelection !== false;
    if (shouldSelectTool) {
      const toolTimeout = options.toolTimeoutMs || (isNodeTest ? 50 : 4000);
      const toolRes = await selectDeepResearch(doc, toolTimeout);
      if (toolRes.success) {
        console.log(`[Bridge CS] Ferramenta Deep Research ativada com sucesso.`);
      } else {
        console.warn(`[Bridge CS] Ferramenta Deep Research não localizada no DOM (${toolRes.error}). Prosseguindo no chat padrão com busca web.`);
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
      console.log(`[Bridge CS] Passo de seleção da ferramenta Deep Research ignorado por configuração.`);
    }

    // 4. Injeção e submissão do prompt sintético
    await injectAndSubmitPrompt(task.activePrompt, doc);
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

    // 8. Localiza o contêiner do relatório final
    const reportEl = findReportContainer(doc) || doc.body;

    // 9. Extrai fontes estruturadas do relatório
    const fontes = extractSources(reportEl);
    console.log(`[Bridge CS] Extraídas ${fontes.length} fonte(s) para tarefa ${task.activeTaskId}.`);

    // 10. Converte o relatório para Markdown semântico
    const markdown = convertToMarkdown(reportEl);
    console.log(`[Bridge CS] Relatório convertido para Markdown (${markdown.length} caracteres).`);

    // 11. Despacha TASK_COMPLETED ao Service Worker
    if (chromeApi?.runtime?.sendMessage) {
      await chromeApi.runtime.sendMessage({
        type: "TASK_COMPLETED",
        taskId: task.activeTaskId,
        markdown,
        fontes
      });
    }

    return {
      success: true,
      taskId: task.activeTaskId,
      plan: planRes,
      monitor: monitorRes,
      markdown,
      fontes
    };
  } catch (err) {
    console.error(`[Bridge CS] Falha durante automação da tarefa ${task?.activeTaskId}:`, err);
    if (chromeApi?.runtime?.sendMessage) {
      await chromeApi.runtime.sendMessage({
        type: "TASK_FAILED",
        taskId: task?.activeTaskId,
        error: err.message || "AUTOMATION_ERROR",
        message: err.message
      });
    }
    throw err;
  }
}

// Inicialização automática quando injetado dinamicamente na página do Gemini Web
if (typeof window !== "undefined" && typeof document !== "undefined" && !isNodeTest) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runContentAutomation().catch((err) => console.error("[Bridge CS] Erro na execução inicial:", err));
    });
  } else {
    runContentAutomation().catch((err) => console.error("[Bridge CS] Erro na execução:", err));
  }
}
