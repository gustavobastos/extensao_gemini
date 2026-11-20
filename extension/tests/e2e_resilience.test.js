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
import {
  MAX_TASK_DURATION_MS,
  HEARTBEAT_TIMEOUT_MS
} from "../background/config.js";
import {
  reportTaskFailure,
  completeTask,
  fetchWithRetry
} from "../background/api.js";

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

describe("E2E Resilience: Watchdog de Timeouts e Heartbeats (REL-01)", () => {
  beforeEach(() => {
    chromeMock._reset();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("dispara watchdog por estouro de MAX_TASK_DURATION_MS em handlePollTick", async () => {
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
    const startedAt = Date.now() - (MAX_TASK_DURATION_MS + 5000);

    await setState({
      activeTaskId: "task-watchdog-global",
      activePrompt: "Pesquisa travada",
      activeTabId: openedTab.id,
      status: "RESEARCH_IN_PROGRESS",
      startedAt: startedAt,
      lastHeartbeatAt: Date.now()
    });

    let reportedFailure = null;
    globalThis.fetch = async (url, options) => {
      if (url.includes("/falha-tarefa")) {
        reportedFailure = JSON.parse(options.body);
        return { status: 200, ok: true, json: async () => ({}) };
      }
      return { status: 404, ok: false };
    };

    await handlePollTick();

    assert.ok(reportedFailure, "reportTaskFailure deve ser chamado pelo watchdog");
    assert.equal(reportedFailure.id, "task-watchdog-global");
    assert.equal(reportedFailure.codigo, "TASK_TIMEOUT");

    // Aba deve ter sido fechada
    const tabs = chromeMock.tabs._getTabs();
    assert.equal(tabs.has(openedTab.id), false, "Aba da tarefa que estourou timeout global deve ser fechada");

    // Fila liberada (estado resetado)
    const state = await getState();
    assert.equal(state.activeTaskId, null);
    assert.equal(state.activeTabId, null);
    assert.equal(state.status, "IDLE");
  });

  it("dispara watchdog por falta de heartbeats durante RESEARCH_IN_PROGRESS", async () => {
    const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
    const staleHeartbeat = Date.now() - (HEARTBEAT_TIMEOUT_MS + 2000);

    await setState({
      activeTaskId: "task-watchdog-hb",
      activePrompt: "Pesquisa congelada",
      activeTabId: openedTab.id,
      status: "RESEARCH_IN_PROGRESS",
      startedAt: Date.now() - 60000,
      lastHeartbeatAt: staleHeartbeat
    });

    let reportedFailure = null;
    globalThis.fetch = async (url, options) => {
      if (url.includes("/falha-tarefa")) {
        reportedFailure = JSON.parse(options.body);
        return { status: 200, ok: true, json: async () => ({}) };
      }
      return { status: 404, ok: false };
    };

    await handlePollTick();

    assert.ok(reportedFailure, "reportTaskFailure deve ser chamado por HEARTBEAT_TIMEOUT");
    assert.equal(reportedFailure.id, "task-watchdog-hb");
    assert.equal(reportedFailure.codigo, "HEARTBEAT_TIMEOUT");

    const tabs = chromeMock.tabs._getTabs();
    assert.equal(tabs.has(openedTab.id), false);

    const state = await getState();
    assert.equal(state.activeTaskId, null);
    assert.equal(state.status, "IDLE");
  });

  it("atualiza lastHeartbeatAt ao receber mensagem de RESEARCH_PROGRESS ou HEARTBEAT", async () => {
    const initialHeartbeat = 100000;
    await setState({
      activeTaskId: "task-hb-update",
      status: "RESEARCH_IN_PROGRESS",
      lastHeartbeatAt: initialHeartbeat
    });

    const res = await handleRuntimeMessage({
      type: "RESEARCH_PROGRESS",
      taskId: "task-hb-update",
      elapsedMs: 45000
    });

    assert.equal(res.received, true);
    const state = await getState();
    assert.ok(state.lastHeartbeatAt > initialHeartbeat, "lastHeartbeatAt deve ter sido atualizado com Date.now()");
  });
});

describe("E2E Resilience: Retries com Backoff Exponencial na Camada de Rede (REL-01)", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("fetchWithRetry realiza novas tentativas em caso de erro 500 transitório e tem sucesso na 3ª tentativa", async () => {
    let attempts = 0;
    globalThis.fetch = async () => {
      attempts++;
      if (attempts < 3) {
        return { status: 503, ok: false };
      }
      return { status: 200, ok: true, text: async () => "ok" };
    };

    const res = await fetchWithRetry("http://localhost:5000/teste", {}, 3, 5);
    assert.equal(res.status, 200);
    assert.equal(attempts, 3, "Deveria ter feito 3 tentativas até o sucesso");
  });

  it("reportTaskFailure tolera 2 falhas de rede iniciais e conclui com sucesso na 3ª tentativa", async () => {
    let attempts = 0;
    globalThis.fetch = async (url) => {
      attempts++;
      if (attempts < 3) {
        throw new Error("Failed to connect");
      }
      return {
        status: 200,
        ok: true,
        json: async () => ({ status: "sucesso" })
      };
    };

    const success = await reportTaskFailure("task-retry-01", "ERROR_CODE", "Erro descritivo");
    assert.equal(success, true);
    assert.equal(attempts, 3);
  });

  it("completeTask tolera falha de rede transitória e conclui entrega do relatório", async () => {
    let attempts = 0;
    globalThis.fetch = async () => {
      attempts++;
      if (attempts === 1) {
        throw new Error("Network drop");
      }
      return {
        status: 200,
        ok: true,
        json: async () => ({ status: "sucesso" })
      };
    };

    const success = await completeTask("task-retry-02", "# Markdown Relatório", [{ url: "https://example.com" }]);
    assert.equal(success, true);
    assert.equal(attempts, 2);
  });

  it("retorna false graciosamente se todas as tentativas de retry falharem", async () => {
    globalThis.fetch = async () => {
      throw new Error("Backend completely down");
    };

    const success = await reportTaskFailure("task-retry-fail", "ERROR", "Falha permanente");
    assert.equal(success, false, "Deve retornar false sem lançar erro não capturado");
  });
});
