/**
 * Testes unitários para o módulo researchMonitor.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment, MockMutationObserver } from "./mocks/dom.js";
import {
  watchResearchCompletion,
  isGenerationActive,
  detectErrorInDOM,
  detectLimitReachedInDOM,
  LIMIT_REACHED_ERROR_CODE
} from "../content/researchMonitor.js";

test("researchMonitor: conclusão imediata quando não há geração ativa e já está estável", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const result = await watchResearchCompletion(container, {
    debounceMs: 50,
    checkIntervalMs: 20,
    timeoutMs: 1000
  });

  assert.equal(result.completed, true);
  assert.ok(typeof result.elapsedMs === "number");
});

test("researchMonitor: conclusão reativa após remoção do botão Stop", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  // Adiciona botão de parada simulando geração ativa
  const stopBtn = document.createElement("button");
  stopBtn.setAttribute("aria-label", "Stop response");
  stopBtn.textContent = "Parar";
  container.appendChild(stopBtn);

  assert.equal(isGenerationActive(container), true);

  // Inicia o monitoramento
  const promise = watchResearchCompletion(container, {
    debounceMs: 100,
    checkIntervalMs: 25,
    timeoutMs: 2000
  });

  // Simula que após 150ms a geração finalizou e o botão Stop foi removido
  setTimeout(() => {
    stopBtn.remove();
    assert.equal(isGenerationActive(container), false);
    MockMutationObserver.triggerAll();
  }, 150);

  const result = await promise;
  assert.equal(result.completed, true);
  assert.ok(result.elapsedMs >= 150);
});

test("researchMonitor: emissão periódica de heartbeats", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const stopBtn = document.createElement("button");
  stopBtn.setAttribute("aria-label", "Interromper resposta");
  container.appendChild(stopBtn);

  const heartbeats = [];
  const promise = watchResearchCompletion(container, {
    debounceMs: 50,
    checkIntervalMs: 20,
    heartbeatIntervalMs: 40,
    timeoutMs: 2000,
    onHeartbeat: (hb) => {
      heartbeats.push(hb);
    }
  });

  // Aguarda 150ms para receber múltiplos heartbeats e então remove o botão
  setTimeout(() => {
    stopBtn.remove();
    MockMutationObserver.triggerAll();
  }, 150);

  await promise;
  assert.ok(heartbeats.length >= 2, `Esperado pelo menos 2 heartbeats, obteve ${heartbeats.length}`);
  assert.ok(heartbeats[0].elapsedMs > 0);
});

test("researchMonitor: detecção de erro explícito no DOM", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const errEl = document.createElement("div");
  errEl.classList.add("error-message");
  errEl.textContent = "Falha temporária no servidor do Gemini";
  container.appendChild(errEl);

  assert.ok(detectErrorInDOM(container));

  await assert.rejects(
    async () => {
      await watchResearchCompletion(container, {
        debounceMs: 50,
        checkIntervalMs: 20,
        timeoutMs: 1000
      });
    },
    {
      name: "Error",
      message: /RESEARCH_FAILED: Falha temporária no servidor do Gemini/
    }
  );
});

test("researchMonitor: timeout defensivo quando a geração nunca termina", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const stopBtn = document.createElement("button");
  stopBtn.setAttribute("aria-label", "Stop response");
  container.appendChild(stopBtn);

  await assert.rejects(
    async () => {
      await watchResearchCompletion(container, {
        debounceMs: 50,
        checkIntervalMs: 20,
        timeoutMs: 120 // Timeout curto para o teste
      });
    },
    {
      name: "Error",
      message: /RESEARCH_TIMEOUT/
    }
  );
});

test("researchMonitor: isGenerationActive ignora botões de Stop ou spinners ocultos (display: none)", () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const stopBtn = document.createElement("button");
  stopBtn.setAttribute("aria-label", "Stop response");
  stopBtn.setAttribute("style", "display: none");
  container.appendChild(stopBtn);

  const spinner = document.createElement("div");
  spinner.classList.add("loading");
  spinner.setAttribute("style", "display: none");
  container.appendChild(spinner);

  assert.equal(isGenerationActive(container), false);
});

test("researchMonitor: conclusão imediata via hasResponseCompleted quando ações de resposta aparecem", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const modelTurn = document.createElement("model-response");
  const msgContent = document.createElement("message-content");
  msgContent.textContent = "Relatório completo e detalhado com informações da pesquisa...";
  modelTurn.appendChild(msgContent);

  const copyBtn = document.createElement("button");
  copyBtn.setAttribute("aria-label", "Copiar resposta");
  copyBtn.textContent = "Copiar";
  modelTurn.appendChild(copyBtn);

  container.appendChild(modelTurn);

  const result = await watchResearchCompletion(container, {
    debounceMs: 1000,
    checkIntervalMs: 20,
    timeoutMs: 2000
  });

  assert.equal(result.completed, true);
});

test("researchMonitor: detectLimitReachedInDOM identifica 'Limite atingido' e variações ignorando prompt do usuário", () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  // Texto do usuário não deve disparar falso positivo
  const userQuery = document.createElement("user-query");
  userQuery.textContent = "Explique o erro Limite atingido no Gemini";
  container.appendChild(userQuery);
  assert.equal(detectLimitReachedInDOM(container), null);

  // Banner ou alerta real de limite atingido
  const banner = document.createElement("div");
  banner.setAttribute("role", "alert");
  banner.textContent = "Limite atingido. Tente novamente mais tarde.";
  container.appendChild(banner);

  const detected = detectLimitReachedInDOM(container);
  assert.ok(detected);
  assert.equal(detected.code, LIMIT_REACHED_ERROR_CODE);
  assert.match(detected.message, /Limite atingido/i);
});

test("researchMonitor: watchResearchCompletion rejeita com 503_LIMIT_REACHED quando limite é atingido", async () => {
  const { document } = setupDOMEnvironment();
  const container = document.body;

  const msg = document.createElement("message-content");
  msg.textContent = "O limite de uso foi atingido para esta conta.";
  container.appendChild(msg);

  await assert.rejects(
    async () => {
      await watchResearchCompletion(container, {
        debounceMs: 50,
        checkIntervalMs: 20,
        timeoutMs: 1000
      });
    },
    {
      name: "Error",
      message: /^503_LIMIT_REACHED:/
    }
  );
});
