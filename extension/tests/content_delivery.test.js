/**
 * Testes de integração do fluxo completo de monitoramento, conversão,
 * extração de fontes, entrega de relatório ao backend local e fechamento de aba.
 */
import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment, MockMutationObserver } from "./mocks/dom.js";
import { createChromeMock } from "./mocks/chrome.js";
import { setState, getState } from "../background/state.js";
import { handleRuntimeMessage } from "../background/background.js";
import { runContentAutomation } from "../content/orchestrator.js";

describe("Content Delivery & SW Integration: Ciclo Completo de Entrega", () => {
  let chromeMock;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    chromeMock = createChromeMock();
    globalThis.chrome = chromeMock;
    setupDOMEnvironment("https://gemini.google.com/app");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("completa ciclo ponta-a-ponta: auth -> deep research -> plano -> streaming -> markdown + fontes -> POST /concluir-tarefa -> fecha aba", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    // 1. Cria uma aba mockada aberta
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });

    // 2. Define estado ativo no SW
    await setState({
      activeTaskId: "task-deliver-42",
      activePrompt: "Pesquisa sobre energias renováveis no Brasil",
      activeTabId: openedTab.id,
      status: "TAB_OPENED"
    });

    // 3. Mock do fetch para interceptar POST /concluir-tarefa
    let completedPayload = null;
    let completedUrl = null;

    globalThis.fetch = async (url, options) => {
      if (url.includes("/concluir-tarefa")) {
        completedUrl = url;
        completedPayload = JSON.parse(options.body);
        return {
          status: 200,
          ok: true,
          json: async () => ({ status: "sucesso", id: "task-deliver-42" })
        };
      }
      return { status: 404, ok: false };
    };

    // 4. Conecta Service Worker para processar mensagens do Content Script
    chromeMock.runtime.onMessage.addListener(async (msg) => {
      return handleRuntimeMessage(msg);
    });

    // 5. Monta a árvore DOM do Gemini:
    // Prompt area & rich-textarea
    const rich = document.createElement("rich-textarea");
    const inputDiv = document.createElement("div");
    inputDiv.setAttribute("contenteditable", "true");
    rich.appendChild(inputDiv);
    document.body.appendChild(rich);

    // Deep research button
    const toolBtn = document.createElement("button");
    toolBtn.setAttribute("aria-label", "Deep Research");
    toolBtn.addEventListener("click", () => {
      toolBtn.setAttribute("aria-pressed", "true");
    });
    document.body.appendChild(toolBtn);

    // Send button
    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    document.body.appendChild(sendBtn);

    // 6. Inicia a automação com timeouts rápidos para ambiente de teste
    const automationPromise = runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      planTimeoutMs: 1500,
      researchTimeoutMs: 2000,
      debounceMs: 50,
      checkIntervalMs: 20,
      heartbeatIntervalMs: 30
    });

    // 7. Simula aprovação de plano após 10ms
    await new Promise((r) => setTimeout(r, 10));
    const approveBtn = document.createElement("button");
    approveBtn.setAttribute("aria-label", "Iniciar pesquisa");
    document.body.appendChild(approveBtn);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [approveBtn] }]);

    // 8. Simula que durante a pesquisa há um botão Stop ativo
    await new Promise((r) => setTimeout(r, 15));
    const stopBtn = document.createElement("button");
    stopBtn.setAttribute("aria-label", "Stop response");
    document.body.appendChild(stopBtn);

    // 9. Simula conclusão da pesquisa: remoção do botão Stop e injeção do relatório final
    await new Promise((r) => setTimeout(r, 80));
    stopBtn.remove();

    const reportContainer = document.createElement("model-response");
    const h1 = document.createElement("h1");
    h1.textContent = "Relatório Executivo: Energias Renováveis";
    reportContainer.appendChild(h1);

    const p = document.createElement("p");
    p.textContent = "A matriz solar e eólica cresceu substancialmente nos últimos anos.";
    reportContainer.appendChild(p);

    // Citações / Fontes
    const link1 = document.createElement("a");
    link1.setAttribute("href", "https://epe.gov.br/pt/publicacoes-dados-abertos");
    link1.textContent = "Dados Abertos da EPE";
    reportContainer.appendChild(link1);

    const link2 = document.createElement("a");
    link2.setAttribute("href", "https://ons.org.br/relatorios");
    link2.textContent = "Operador Nacional do Sistema";
    reportContainer.appendChild(link2);

    // Botão de interface a ser ignorado
    const copyBtn = document.createElement("button");
    copyBtn.setAttribute("aria-label", "Copy code");
    copyBtn.textContent = "Copiar";
    reportContainer.appendChild(copyBtn);

    document.body.appendChild(reportContainer);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [reportContainer] }]);

    // 10. Aguarda conclusão do ciclo completo
    const result = await automationPromise;

    // Verificações do resultado do Content Script
    assert.equal(result.success, true);
    assert.equal(result.taskId, "task-deliver-42");
    assert.match(result.markdown, /# Relatório Executivo: Energias Renováveis/);
    assert.match(result.markdown, /A matriz solar e eólica/);
    assert.doesNotMatch(result.markdown, /Copiar/);

    assert.equal(result.fontes.length, 2);
    assert.deepEqual(result.fontes[0], {
      titulo: "Dados Abertos da EPE",
      url: "https://epe.gov.br/pt/publicacoes-dados-abertos"
    });

    // Verificações do payload enviado ao backend via API
    assert.ok(completedPayload, "POST /concluir-tarefa deve ter sido chamado");
    assert.match(completedUrl, /\/concluir-tarefa$/);
    assert.equal(completedPayload.id, "task-deliver-42");
    assert.match(completedPayload.markdown_relatorio, /# Relatório Executivo/);
    assert.equal(completedPayload.fontes.length, 2);

    // Verificações do Service Worker: aba deve ter sido fechada e estado resetado para IDLE
    const remainingTabs = chromeMock.tabs._getTabs();
    assert.equal(remainingTabs.has(openedTab.id), false, "Aba do Gemini deve ter sido fechada após conclusão");

    const finalState = await getState();
    assert.equal(finalState.activeTaskId, null);
    assert.equal(finalState.activeTabId, null);
    assert.equal(finalState.status, "IDLE");
  });

  it("trata falha no endpoint /concluir-tarefa reportando erro e mantendo estado consistente", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });

    await setState({
      activeTaskId: "task-fail-api",
      activePrompt: "Pesquisa com falha no backend",
      activeTabId: openedTab.id,
      status: "TAB_OPENED"
    });

    let failureReported = null;

    globalThis.fetch = async (url, options) => {
      if (url.includes("/concluir-tarefa")) {
        // Simula erro 500 do servidor
        return { status: 500, ok: false };
      }
      if (url.includes("/falha-tarefa")) {
        failureReported = JSON.parse(options.body);
        return { status: 200, ok: true, json: async () => ({}) };
      }
      return { status: 404, ok: false };
    };

    chromeMock.runtime.onMessage.addListener(async (msg) => {
      return handleRuntimeMessage(msg);
    });

    const swResponse = await handleRuntimeMessage({
      type: "TASK_COMPLETED",
      taskId: "task-fail-api",
      markdown: "# Relatório",
      fontes: []
    });

    assert.equal(swResponse.success, false);
    assert.equal(swResponse.error, "API_DELIVERY_FAILED");
    assert.ok(failureReported);
    assert.equal(failureReported.id, "task-fail-api");
    assert.equal(failureReported.codigo, "API_DELIVERY_FAILED");
  });
});
