import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createChromeMock } from "./mocks/chrome.js";
import { ALARM_NAME, POLL_INTERVAL_MINUTES } from "../background/config.js";
import { getState, setState } from "../background/state.js";

const chromeMock = createChromeMock();
globalThis.chrome = chromeMock;

const originalFetch = globalThis.fetch;

// Importação dinâmica para garantir que globalThis.chrome já esteja definido
const { handlePollTick, handleTabRemoved, handleRuntimeMessage, initExtension } = await import("../background/background.js");

beforeEach(() => {
  chromeMock._reset();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("Service Worker: initExtension registra alarme corretamente", async () => {
  await initExtension();

  const alarms = chromeMock.alarms._getAlarms();
  assert.equal(alarms.has(ALARM_NAME), true);
  const registered = alarms.get(ALARM_NAME);
  assert.equal(registered.periodInMinutes, POLL_INTERVAL_MINUTES);
});

test("Service Worker: handlePollTick quando fila vazia não abre abas", async () => {
  globalThis.fetch = async () => ({
    status: 204,
    ok: true
  });

  await handlePollTick();

  const tabs = chromeMock.tabs._getTabs();
  assert.equal(tabs.size, 0);

  const state = await getState();
  assert.equal(state.activeTaskId, null);
  assert.equal(state.status, "IDLE");
});

test("Service Worker: handlePollTick com tarefa abre aba em background e atualiza estado", async () => {
  const task = { id: "task-001", prompt: "Pesquisa de Mercado", status: "PENDING" };

  globalThis.fetch = async (url) => {
    if (url.includes("/proxima-tarefa")) {
      return {
        status: 200,
        ok: true,
        json: async () => task
      };
    }
    return { status: 404, ok: false };
  };

  await handlePollTick();

  // Verifica se a aba foi aberta com active: true
  const tabs = chromeMock.tabs._getTabs();
  assert.equal(tabs.size, 1);
  const [openedTab] = tabs.values();
  assert.equal(openedTab.active, true);
  assert.match(openedTab.url, /gemini\.google\.com/);

  // Verifica persistência no storage
  const state = await getState();
  assert.equal(state.activeTaskId, "task-001");
  assert.equal(state.activePrompt, "Pesquisa de Mercado");
  assert.equal(state.activeTabId, openedTab.id);
  assert.equal(state.status, "TAB_OPENED");
});

test("Service Worker: concorrência em handlePollTick respeita tarefa já ativa", async () => {
  // Configura estado simulando tarefa em execução e aba aberta
  const openedTab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app", active: false });
  await setState({
    activeTaskId: "task-in-progress",
    activeTabId: openedTab.id,
    status: "PROCESSING"
  });

  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return { status: 200, ok: true, json: async () => ({ id: "task-new" }) };
  };

  await handlePollTick();

  assert.equal(fetchCalled, false, "fetchNextTask não deveria ser chamado quando já há tarefa ativa com aba aberta");
  const tabs = chromeMock.tabs._getTabs();
  assert.equal(tabs.size, 1, "Nenhuma aba adicional deve ser aberta");
});

test("Service Worker: handleTabRemoved detecta fechamento da aba ativa e notifica falha", async () => {
  await setState({
    activeTaskId: "task-999",
    activeTabId: 555,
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

  // Simula fechamento da aba ativa
  await handleTabRemoved(555);

  assert.ok(reportedFailure, "reportTaskFailure deve ser invocado");
  assert.equal(reportedFailure.id, "task-999");
  assert.equal(reportedFailure.codigo, "TAB_CLOSED_PREMATURELY");

  // Estado deve ter sido limpo
  const state = await getState();
  assert.equal(state.activeTaskId, null);
  assert.equal(state.activeTabId, null);
  assert.equal(state.status, "IDLE");
});

test("Service Worker: handleTabRemoved ignora fechamento de aba não relacionada", async () => {
  await setState({
    activeTaskId: "task-999",
    activeTabId: 555,
    status: "TAB_OPENED"
  });

  let failureCalled = false;
  globalThis.fetch = async () => {
    failureCalled = true;
    return { status: 200, ok: true };
  };

  await handleTabRemoved(777); // Outra aba

  assert.equal(failureCalled, false);
  const state = await getState();
  assert.equal(state.activeTaskId, "task-999");
});

test("Service Worker: handleTabRemoved ignora fechamento intencional via closeGeminiTab", async () => {
  const { closeGeminiTab } = await import("../background/tabManager.js");
  const tab = await chromeMock.tabs.create({ url: "https://gemini.google.com/app" });
  await setState({
    activeTaskId: "task-finish",
    activeTabId: tab.id,
    status: "RESEARCH_COMPLETED"
  });

  let failureCalled = false;
  globalThis.fetch = async () => {
    failureCalled = true;
    return { status: 200, ok: true };
  };

  // Fecha deliberadamente pelo service worker
  await closeGeminiTab(tab.id);

  // Disparo do evento de remoção do Chrome
  await handleTabRemoved(tab.id);

  assert.equal(failureCalled, false, "Não deve reportar falha em fechamento intencional");
});

test("Service Worker: GET_ACTIVE_TASK bloqueia aba não autorizada e entrega tarefa apenas uma vez", async () => {
  await setState({
    activeTaskId: "task-once-123",
    activePrompt: "Pesquisa única",
    activeTabId: 200,
    status: "TAB_OPENED"
  });

  // 1. Outra aba do Gemini não deve receber a tarefa
  const unauthorizedRes = await handleRuntimeMessage(
    { type: "GET_ACTIVE_TASK" },
    { tab: { id: 999 } }
  );
  assert.equal(unauthorizedRes.activeTaskId, null);
  assert.equal(unauthorizedRes.activePrompt, null);

  // 2. Aba autorizada recebe a tarefa na primeira chamada e muda status para INJECTING_PROMPT
  const authorizedRes = await handleRuntimeMessage(
    { type: "GET_ACTIVE_TASK" },
    { tab: { id: 200 } }
  );
  assert.equal(authorizedRes.activeTaskId, "task-once-123");
  assert.equal(authorizedRes.activePrompt, "Pesquisa única");
  assert.equal(authorizedRes.status, "INJECTING_PROMPT");

  // 3. Reload da mesma aba (segunda chamada) não deve receber a tarefa novamente
  const secondRes = await handleRuntimeMessage(
    { type: "GET_ACTIVE_TASK" },
    { tab: { id: 200 } }
  );
  assert.equal(secondRes.activeTaskId, null);
  assert.equal(secondRes.activePrompt, null);
});

test("Service Worker: handlePollTick ignora chamadas concorrentes enquanto polling está em andamento", async () => {
  let fetchCount = 0;
  let resolveFetch;
  globalThis.fetch = () => {
    fetchCount++;
    return new Promise((resolve) => {
      resolveFetch = resolve;
    });
  };

  const firstTick = handlePollTick();
  const secondTick = handlePollTick();

  await secondTick;
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(fetchCount, 1, "Segunda chamada concorrente não deve disparar novo fetchNextTask");

  resolveFetch({ status: 204, ok: true });
  await firstTick;
  assert.equal(fetchCount, 1);
});

test("Service Worker: chamadas concorrentes a GET_ACTIVE_TASK entregam tarefa no máximo uma vez", async () => {
  await setState({
    activeTaskId: "task-race-456",
    activePrompt: "Pesquisa concorrente",
    activeTabId: 300,
    status: "TAB_OPENED"
  });

  const [res1, res2] = await Promise.all([
    handleRuntimeMessage({ type: "GET_ACTIVE_TASK" }, { tab: { id: 300 } }),
    handleRuntimeMessage({ type: "GET_ACTIVE_TASK" }, { tab: { id: 300 } })
  ]);

  const delivered = [res1, res2].filter((r) => r && r.activeTaskId === "task-race-456");
  const ignored = [res1, res2].filter((r) => r && r.activeTaskId === null);

  assert.equal(delivered.length, 1, "Apenas uma chamada concorrente pode receber a tarefa");
  assert.equal(ignored.length, 1, "A segunda chamada concorrente deve ser ignorada");
});

test("Service Worker: handlePollTick com activeTaskId sem activeTabId não busca nova tarefa", async () => {
  await setState({
    activeTaskId: "task-orphan-789",
    activePrompt: "Orphan task",
    activeTabId: null,
    status: "TAB_OPENED",
    startedAt: Date.now(),
    lastHeartbeatAt: Date.now()
  });

  const calledEndpoints = [];
  globalThis.fetch = async (url) => {
    calledEndpoints.push(url);
    return { status: 200, ok: true, json: async () => ({ status: "sucesso" }) };
  };

  await handlePollTick();

  assert.equal(calledEndpoints.some((u) => u.includes("/proxima-tarefa")), false, "Não deve consultar /proxima-tarefa");
  assert.equal(calledEndpoints.some((u) => u.includes("/falha-tarefa")), true, "Deve reportar INVALID_ACTIVE_STATE");
  const finalState = await getState();
  assert.equal(finalState.activeTaskId, null);
  assert.equal(finalState.status, "IDLE");
});

test("Service Worker: trava de dispatchedTaskIds bloqueia re-execução da mesma tarefa no polling e GET_ACTIVE_TASK", async () => {
  await setState({
    activeTaskId: null,
    activeTabId: null,
    activePrompt: null,
    status: "IDLE",
    dispatchedTaskIds: ["task-lock-dup-1"]
  });

  let tabsCreated = 0;
  const origTabsCreate = chrome.tabs.create;
  chrome.tabs.create = (opts, cb) => {
    tabsCreated++;
    origTabsCreate(opts, cb);
  };

  globalThis.fetch = async () => ({
    status: 200,
    ok: true,
    json: async () => ({
      tarefa: { id: "task-lock-dup-1", prompt: "Prompt já despachado", status: "em_progresso" }
    })
  });

  try {
    await handlePollTick();
    assert.equal(tabsCreated, 0, "Não deve abrir nova aba para tarefa já presente em dispatchedTaskIds");

    // Mesmo se o estado estivesse em TAB_OPENED, GET_ACTIVE_TASK deve bloquear entrega repetida
    await setState({
      activeTaskId: "task-lock-dup-1",
      activePrompt: "Prompt já despachado",
      activeTabId: 400,
      status: "TAB_OPENED",
      dispatchedTaskIds: ["task-lock-dup-1"]
    });

    const claimRes = await handleRuntimeMessage({ type: "GET_ACTIVE_TASK" }, { tab: { id: 400 } });
    assert.equal(claimRes.activeTaskId, null, "GET_ACTIVE_TASK deve bloquear tarefa já despachada");
  } finally {
    chrome.tabs.create = origTabsCreate;
  }
});
