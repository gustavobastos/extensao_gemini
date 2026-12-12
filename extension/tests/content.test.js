import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment, MockMutationObserver } from "../tests/mocks/dom.js";
import { createChromeMock } from "../tests/mocks/chrome.js";
import { setState, getState } from "../background/state.js";
import { handleRuntimeMessage } from "../background/background.js";
import { runContentAutomation } from "../content/orchestrator.js";

describe("content.js: Orquestração integrada do Content Script", () => {
  let chromeMock;

  beforeEach(() => {
    chromeMock = createChromeMock();
    globalThis.chrome = chromeMock;
    setupDOMEnvironment("https://gemini.google.com/app");
  });

  it("interrompe e notifica AUTH_REQUIRED quando usuário não está autenticado", async () => {
    const { document } = setupDOMEnvironment("https://accounts.google.com/signin");
    let receivedMessage = null;

    chromeMock.runtime.onMessage.addListener(async (msg) => {
      receivedMessage = msg;
      return handleRuntimeMessage(msg);
    });

    const result = await runContentAutomation({
      doc: document,
      currentUrl: "https://accounts.google.com/signin",
      chrome: chromeMock
    });

    assert.equal(result.success, false);
    assert.equal(result.reason, "REDIRECTED_TO_LOGIN");
    assert.equal(receivedMessage?.type, "AUTH_REQUIRED");
  });

  it("retorna NO_ACTIVE_TASK se não houver tarefa pendente na fila", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    // Adiciona indicador de auth
    const rich = document.createElement("rich-textarea");
    document.body.appendChild(rich);

    chromeMock.runtime.onMessage.addListener(async (msg) => {
      return handleRuntimeMessage(msg);
    });

    const result = await runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock
    });

    assert.equal(result.success, false);
    assert.equal(result.reason, "NO_ACTIVE_TASK");
  });

  it("executa ciclo completo com sucesso: auth -> tool -> inject -> approve -> PLAN_APPROVED", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    // 1. Configura estado ativo no Service Worker
    await setState({
      activeTaskId: "task-auto-123",
      activePrompt: "Pesquisa Completa de Inteligência Artificial",
      status: "TAB_OPENED"
    });

    chromeMock.runtime.onMessage.addListener(async (msg) => {
      return handleRuntimeMessage(msg);
    });

    // 2. Prepara DOM do Gemini:
    // Prompt area & rich-textarea
    const rich = document.createElement("rich-textarea");
    const inputDiv = document.createElement("div");
    inputDiv.setAttribute("contenteditable", "true");
    rich.appendChild(inputDiv);
    document.body.appendChild(rich);

    // Deep research button
    const toolBtn = document.createElement("button");
    toolBtn.setAttribute("aria-label", "Deep Research");
    let toolClicked = false;
    toolBtn.addEventListener("click", () => {
      toolClicked = true;
      toolBtn.setAttribute("aria-pressed", "true");
    });
    document.body.appendChild(toolBtn);

    // Send button
    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    let sendClicked = false;
    sendBtn.addEventListener("click", () => {
      sendClicked = true;
    });
    document.body.appendChild(sendBtn);

    // Prepara aprovação reativa do plano
    const planPromise = runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      planTimeoutMs: 2000,
      stopAfterPlanApproval: true
    });

    // Aguarda um tick e injeta o botão de plano dinamicamente
    await new Promise((r) => setTimeout(r, 10));
    const approveBtn = document.createElement("button");
    approveBtn.setAttribute("aria-label", "Start research");
    let approveClicked = false;
    approveBtn.addEventListener("click", () => {
      approveClicked = true;
    });
    document.body.appendChild(approveBtn);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [approveBtn] }]);

    const result = await planPromise;

    assert.equal(result.success, true);
    assert.equal(result.taskId, "task-auto-123");
    // Por padrão a pesquisa direta é feita sem clicar em ferramentas
    assert.equal(toolClicked, false);
    assert.equal(sendClicked, true);
    assert.equal(approveClicked, true);

    // Valida que o Service Worker atualizou status para RESEARCH_IN_PROGRESS
    const updatedState = await getState();
    assert.equal(updatedState.status, "RESEARCH_IN_PROGRESS");
  });

  it("permite ignorar a seleção de ferramenta quando enableToolSelection é explicitamente false", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    await setState({
      activeTaskId: "task-tool-skip",
      activePrompt: "Pesquisa Sem Seleção de Ferramenta",
      status: "TAB_OPENED"
    });

    chromeMock.runtime.onMessage.addListener(async (msg) => {
      return handleRuntimeMessage(msg);
    });

    const rich = document.createElement("rich-textarea");
    const inputDiv = document.createElement("div");
    inputDiv.setAttribute("contenteditable", "true");
    rich.appendChild(inputDiv);
    document.body.appendChild(rich);

    const toolBtn = document.createElement("button");
    toolBtn.setAttribute("aria-label", "Deep Research");
    let toolClicked = false;
    toolBtn.addEventListener("click", () => {
      toolClicked = true;
    });
    document.body.appendChild(toolBtn);

    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    sendBtn.addEventListener("click", () => {});
    document.body.appendChild(sendBtn);

    const planPromise = runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      planTimeoutMs: 2000,
      enableToolSelection: false,
      stopAfterPlanApproval: true
    });

    await new Promise((r) => setTimeout(r, 10));
    const approveBtn = document.createElement("button");
    approveBtn.setAttribute("aria-label", "Start research");
    document.body.appendChild(approveBtn);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [approveBtn] }]);

    const result = await planPromise;
    assert.equal(result.success, true);
    assert.equal(toolClicked, false);
  });

  it("aciona a seleção de ferramenta quando enableToolSelection é explicitamente true", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    await setState({
      activeTaskId: "task-tool-explicit",
      activePrompt: "Pesquisa Explícita com Ferramenta",
      status: "TAB_OPENED"
    });

    chromeMock.runtime.onMessage.addListener(async (msg) => {
      return handleRuntimeMessage(msg);
    });

    const rich = document.createElement("rich-textarea");
    const inputDiv = document.createElement("div");
    inputDiv.setAttribute("contenteditable", "true");
    rich.appendChild(inputDiv);
    document.body.appendChild(rich);

    const toolBtn = document.createElement("button");
    toolBtn.setAttribute("aria-label", "Deep Research");
    let toolClicked = false;
    toolBtn.addEventListener("click", () => {
      toolClicked = true;
      toolBtn.setAttribute("aria-pressed", "true");
    });
    document.body.appendChild(toolBtn);

    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    sendBtn.addEventListener("click", () => {});
    document.body.appendChild(sendBtn);

    const planPromise = runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      planTimeoutMs: 2000,
      enableToolSelection: true,
      stopAfterPlanApproval: true
    });

    await new Promise((r) => setTimeout(r, 10));
    const approveBtn = document.createElement("button");
    approveBtn.setAttribute("aria-label", "Start research");
    document.body.appendChild(approveBtn);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [approveBtn] }]);

    const result = await planPromise;
    assert.equal(result.success, true);
    assert.equal(toolClicked, true);
  });

  it("notifica TASK_FAILED se a ferramenta Deep Research não estiver disponível quando enableToolSelection=true", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    await setState({
      activeTaskId: "task-fail-999",
      activePrompt: "Prompt sem ferramenta",
      status: "TAB_OPENED"
    });

    let reportedFailure = null;
    chromeMock.runtime.onMessage.addListener(async (msg) => {
      if (msg.type === "TASK_FAILED") {
        reportedFailure = msg;
      }
      return handleRuntimeMessage(msg);
    });

    // DOM possui apenas prompt area sem o botão Deep Research
    const rich = document.createElement("rich-textarea");
    document.body.appendChild(rich);

    const result = await runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      enableToolSelection: true,
      requireTool: true
    });

    assert.equal(result.success, false);
    assert.equal(result.error, "DEEP_RESEARCH_UNAVAILABLE");
    assert.equal(reportedFailure?.error, "DEEP_RESEARCH_UNAVAILABLE");
  });

  it("notifica TASK_FAILED com código 503_LIMIT_REACHED quando 'Limite atingido' aparece na página de busca", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    await setState({
      activeTaskId: "task-limit-503",
      activePrompt: "Pesquisa bloqueada por limite",
      status: "TAB_OPENED"
    });

    let reportedFailure = null;
    chromeMock.runtime.onMessage.addListener(async (msg) => {
      if (msg.type === "TASK_FAILED") {
        reportedFailure = msg;
      }
      return handleRuntimeMessage(msg);
    });

    // DOM autenticado, mas com banner de limite atingido na página
    const rich = document.createElement("rich-textarea");
    document.body.appendChild(rich);

    const limitBanner = document.createElement("div");
    limitBanner.setAttribute("role", "alert");
    limitBanner.textContent = "Limite atingido. Você atingiu seu limite diário.";
    document.body.appendChild(limitBanner);

    await assert.rejects(
      async () => {
        await runContentAutomation({
          doc: document,
          currentUrl: "https://gemini.google.com/app",
          chrome: chromeMock
        });
      },
      {
        name: "Error",
        message: /^503_LIMIT_REACHED:/
      }
    );

    assert.equal(reportedFailure?.type, "TASK_FAILED");
    assert.equal(reportedFailure?.taskId, "task-limit-503");
    assert.equal(reportedFailure?.error, "503_LIMIT_REACHED");
    assert.match(reportedFailure?.message || "", /Limite atingido/i);
  });

  it("bloqueia segunda chamada de runContentAutomation para a mesma tarefa ou prompt no mesmo documento", async () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");

    const richTextarea = document.createElement("rich-textarea");
    const input = document.createElement("div");
    input.setAttribute("contenteditable", "true");
    richTextarea.appendChild(input);

    let sendClicks = 0;
    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Enviar");
    sendBtn.addEventListener("click", () => {
      sendClicks++;
    });

    document.body.appendChild(richTextarea);
    document.body.appendChild(sendBtn);

    const task = {
      activeTaskId: "task-dup-cs-1",
      activePrompt: "Prompt único no mesmo documento"
    };

    const first = await runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      task,
      stopAfterPlanApproval: true,
      planTimeoutMs: 50,
      allowDirectResponse: true
    }).catch(() => null);

    // Mesmo se chamado novamente no mesmo documento, deve ser bloqueado antes de injetar
    const second = await runContentAutomation({
      doc: document,
      currentUrl: "https://gemini.google.com/app",
      chrome: chromeMock,
      task,
      stopAfterPlanApproval: true,
      planTimeoutMs: 50,
      allowDirectResponse: true
    });

    assert.equal(sendClicks, 1, "O prompt só pode ser submetido uma vez no documento");
    assert.equal(second.success, false);
    assert.equal(second.reason, "DUPLICATE_SUBMISSION_BLOCKED");
    assert.ok(first === null || first?.success === true);
  });
});
