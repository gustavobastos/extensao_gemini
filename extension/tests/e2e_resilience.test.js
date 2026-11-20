/**
 * Suíte de testes automatizados de resiliência e tratamento de falhas (REL-01, REL-02).
 * Cobre:
 * - Redirecionamento Google Auth (chrome.tabs.onUpdated -> accounts.google.com)
 * - Mensagens AUTH_REQUIRED originadas no Content Script
 * - Watchdog de timeouts e heartbeats no Service Worker
 * - Retries defensivos na camada de API
 */
import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createChromeMock } from "./mocks/chrome.js";
import { getState, setState } from "../background/state.js";

const chromeMock = createChromeMock();
globalThis.chrome = chromeMock;

const originalFetch = globalThis.fetch;

// Import dinâmico do background.js com globalThis.chrome ativo
const {
  handleTabUpdated,
  handleTabRemoved,
  handleRuntimeMessage,
  handlePollTick
} = await import("../background/background.js");

describe("E2E Resilience: Detecção de Auth & Interceptação de Redirects (REL-02)", () => {
  beforeEach(() => {
    chromeMock._reset();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("detecta redirecionamento para accounts.google.com via changeInfo.url, reporta AUTH_REQUIRED e fecha aba", async () => {
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
    await setState({
      activeTaskId: "task-auth-01",
      activePrompt: "Pesquisa confidencial",
      activeTabId: openedTab.id,
      status: "TAB_OPENED"
    });

    let reportedFailure = null;
    globalThis.fetch = async (url, options) => {
      if (url.includes("/falha-tarefa")) {
        reportedFailure = JSON.parse(options.body);
        return { status: 200, ok: true, json: async () => ({ status: "sucesso" }) };
      }
      return { status: 404, ok: false };
    };

    // Simula navegação para login do Google
    await handleTabUpdated(openedTab.id, { url: "https://accounts.google.com/signin/v2/identifier" }, null);

    assert.ok(reportedFailure, "reportTaskFailure deve ter sido chamado");
    assert.equal(reportedFailure.id, "task-auth-01");
    assert.equal(reportedFailure.codigo, "AUTH_REQUIRED");

    // Aba deve ter sido fechada
    const tabs = chromeMock.tabs._getTabs();
    assert.equal(tabs.has(openedTab.id), false, "Aba do Gemini redirecionada para auth deve ser fechada");

    // Estado da tarefa deve ter sido limpo
    const state = await getState();
    assert.equal(state.activeTaskId, null);
    assert.equal(state.activeTabId, null);
    assert.equal(state.status, "IDLE");
  });

  it("detecta redirecionamento para accounts.google.com via tab.url quando changeInfo.url não contém a URL", async () => {
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
    await setState({
      activeTaskId: "task-auth-02",
      activePrompt: "Pesquisa prompt",
      activeTabId: openedTab.id,
      status: "TAB_OPENED"
    });

    let reportedFailure = null;
    globalThis.fetch = async (url, options) => {
      if (url.includes("/falha-tarefa")) {
        reportedFailure = JSON.parse(options.body);
        return { status: 200, ok: true, json: async () => ({}) };
      }
      return { status: 404, ok: false };
    };

    await handleTabUpdated(
      openedTab.id,
      { status: "complete" },
      { id: openedTab.id, url: "https://accounts.google.com/ServiceLogin" }
    );

    assert.ok(reportedFailure);
    assert.equal(reportedFailure.id, "task-auth-02");
    assert.equal(reportedFailure.codigo, "AUTH_REQUIRED");

    const tabs = chromeMock.tabs._getTabs();
    assert.equal(tabs.has(openedTab.id), false);

    const state = await getState();
    assert.equal(state.activeTaskId, null);
    assert.equal(state.status, "IDLE");
  });

  it("ignora atualizações de aba não associadas à tarefa ativa ou sem redirecionamento para accounts.google.com", async () => {
    const activeTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
    const otherTab = await chromeMock.tabs.create({ url: "https://google.com", active: true });

    await setState({
      activeTaskId: "task-auth-03",
      activeTabId: activeTab.id,
      status: "TAB_OPENED"
    });

    let fetchCalled = false;
    globalThis.fetch = async () => {
      fetchCalled = true;
      return { status: 200, ok: true };
    };

    // Atualização em outra aba navegando para accounts.google.com
    await handleTabUpdated(otherTab.id, { url: "https://accounts.google.com" }, null);
    assert.equal(fetchCalled, false, "Não deve reportar falha para aba não monitorada");

    // Atualização na aba ativa com navegação legítima no Gemini
    await handleTabUpdated(activeTab.id, { url: "https://gemini.google.com/app/chat/123" }, null);
    assert.equal(fetchCalled, false, "Não deve reportar falha para URL legítima do Gemini");

    const state = await getState();
    assert.equal(state.activeTaskId, "task-auth-03");
  });

  it("trata mensagem AUTH_REQUIRED recebida do content script fechando a aba e resetando o estado", async () => {
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
    await setState({
      activeTaskId: "task-auth-cs",
      activePrompt: "Pesquisa prompt",
      activeTabId: openedTab.id,
      status: "TAB_OPENED"
    });

    let reportedFailure = null;
    globalThis.fetch = async (url, options) => {
      if (url.includes("/falha-tarefa")) {
        reportedFailure = JSON.parse(options.body);
        return { status: 200, ok: true, json: async () => ({}) };
      }
      return { status: 404, ok: false };
    };

    const response = await handleRuntimeMessage({
      type: "AUTH_REQUIRED",
      reason: "SIGN_IN_BUTTON_FOUND"
    });

    assert.equal(response.received, true);
    assert.ok(reportedFailure);
    assert.equal(reportedFailure.id, "task-auth-cs");
    assert.equal(reportedFailure.codigo, "AUTH_REQUIRED");

    // Aba deve ter sido fechada
    const tabs = chromeMock.tabs._getTabs();
    assert.equal(tabs.has(openedTab.id), false, "Aba do Gemini deve ser fechada após AUTH_REQUIRED do Content Script");

    const state = await getState();
    assert.equal(state.activeTaskId, null);
    assert.equal(state.status, "IDLE");
  });
});
