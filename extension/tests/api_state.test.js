import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createChromeMock } from "./mocks/chrome.js";
import { getState, setState, clearActiveTaskState, DEFAULT_STATE } from "../background/state.js";
import { fetchNextTask, reportTaskFailure, completeTask } from "../background/api.js";

const chromeMock = createChromeMock();
globalThis.chrome = chromeMock;

const originalFetch = globalThis.fetch;

beforeEach(() => {
  chromeMock._reset();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("State Manager: getState retorna defaults quando o storage está vazio", async () => {
  const state = await getState();
  assert.deepEqual(state, {
    activeTaskId: null,
    activeTabId: null,
    activePrompt: null,
    status: "IDLE",
    lastHeartbeatAt: null,
    dispatchedTaskIds: []
  });
});

test("State Manager: setState grava e mescla dados recuperados por getState", async () => {
  await setState({ activeTaskId: "task-123", status: "PROCESSING" });

  const state = await getState();
  assert.equal(state.activeTaskId, "task-123");
  assert.equal(state.status, "PROCESSING");
  assert.equal(state.activeTabId, null);

  // Solicitar chave específica
  const partial = await getState("activeTaskId");
  assert.deepEqual(partial, { activeTaskId: "task-123" });
});

test("State Manager: clearActiveTaskState redefine chaves de tarefa para IDLE", async () => {
  await setState({
    activeTaskId: "task-456",
    activeTabId: 999,
    activePrompt: "Pesquisa IA",
    status: "ACTIVE",
    customKey: "preserved"
  });

  await clearActiveTaskState();

  const state = await getState();
  assert.equal(state.activeTaskId, null);
  assert.equal(state.activeTabId, null);
  assert.equal(state.activePrompt, null);
  assert.equal(state.status, "IDLE");

  const fullStore = chromeMock.storage.local._getStore();
  assert.equal(fullStore.customKey, "preserved");
});

test("Bridge API: fetchNextTask retorna dados da tarefa em caso de status 200", async () => {
  const mockTask = { id: "task-abc", prompt: "Analisar mercado", status: "PENDING" };
  globalThis.fetch = async (url, options) => {
    assert.match(url, /\/proxima-tarefa$/);
    assert.equal(options.method, "GET");
    return {
      status: 200,
      ok: true,
      json: async () => mockTask
    };
  };

  const task = await fetchNextTask();
  assert.deepEqual(task, mockTask);
});

test("Bridge API: fetchNextTask desempacota resposta envelopada { tarefa: { id: ... } }", async () => {
  const mockTask = { id: "task-real-fastapi", prompt: "Análise profunda", status: "em_progresso" };
  globalThis.fetch = async () => ({
    status: 200,
    ok: true,
    json: async () => ({ tarefa: mockTask })
  });

  const task = await fetchNextTask();
  assert.deepEqual(task, mockTask);
});

test("Bridge API: fetchNextTask retorna null quando backend retorna { tarefa: null }", async () => {
  globalThis.fetch = async () => ({
    status: 200,
    ok: true,
    json: async () => ({ tarefa: null })
  });

  const task = await fetchNextTask();
  assert.equal(task, null);
});

test("Bridge API: fetchNextTask retorna null em caso de status 204 (sem tarefas)", async () => {
  globalThis.fetch = async () => {
    return {
      status: 204,
      ok: true
    };
  };

  const task = await fetchNextTask();
  assert.equal(task, null);
});

test("Bridge API: fetchNextTask trata defensivamente falha de conexão sem quebrar", async () => {
  globalThis.fetch = async () => {
    const error = new Error("connect ECONNREFUSED 127.0.0.1:5000");
    throw error;
  };

  const task = await fetchNextTask();
  assert.equal(task, null);
});

test("Bridge API: reportTaskFailure envia payload correto para /falha-tarefa", async () => {
  let calledUrl = null;
  let sentBody = null;

  globalThis.fetch = async (url, options) => {
    calledUrl = url;
    sentBody = JSON.parse(options.body);
    return {
      status: 200,
      ok: true,
      json: async () => ({ status: "recorded" })
    };
  };

  const ok = await reportTaskFailure("task-123", "TAB_CLOSED", "Usuário fechou a aba");
  assert.equal(ok, true);
  assert.match(calledUrl, /\/falha-tarefa$/);
  assert.deepEqual(sentBody, {
    id: "task-123",
    erro: "TAB_CLOSED",
    codigo: "TAB_CLOSED"
  });
});

test("Bridge API: completeTask envia payload de conclusão para /concluir-tarefa", async () => {
  let calledUrl = null;
  let sentBody = null;

  globalThis.fetch = async (url, options) => {
    calledUrl = url;
    sentBody = JSON.parse(options.body);
    return {
      status: 200,
      ok: true,
      json: async () => ({ status: "completed" })
    };
  };

  const ok = await completeTask("task-123", "# Relatório Final", [{ url: "https://example.com" }]);
  assert.equal(ok, true);
  assert.match(calledUrl, /\/concluir-tarefa$/);
  assert.deepEqual(sentBody, {
    id: "task-123",
    markdown_relatorio: "# Relatório Final",
    fontes: [{ url: "https://example.com" }]
  });
});
