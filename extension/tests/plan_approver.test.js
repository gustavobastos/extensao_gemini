import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment, MockMutationObserver } from "../tests/mocks/dom.js";
import { watchAndApprovePlan } from "../content/planApprover.js";

describe("planApprover: Observador e aprovação autônoma do plano", () => {
  beforeEach(() => {
    setupDOMEnvironment("https://gemini.google.com/app");
  });

  it("aprova imediatamente se o botão de início já estiver presente no DOM", async () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Start research");
    let clicked = false;
    btn.addEventListener("click", () => {
      clicked = true;
    });
    document.body.appendChild(btn);

    const result = await watchAndApprovePlan(document.body, 1000);
    assert.equal(result.approved, true);
    assert.equal(clicked, true);
  });

  it("aprova reativamente quando o botão é inserido dinamicamente via MutationObserver", async () => {
    const { document } = setupDOMEnvironment();
    let clicked = false;

    // Inicia a observação antes do botão existir
    const promise = watchAndApprovePlan(document.body, 2000);

    // Simula renderização do card pelo Gemini
    const planCard = document.createElement("div");
    const btn = document.createElement("button");
    btn.textContent = "Iniciar pesquisa";
    btn.addEventListener("click", () => {
      clicked = true;
    });
    planCard.appendChild(btn);
    document.body.appendChild(planCard);

    // Dispara notificação de mutação para os observers ativos
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [planCard] }]);

    const result = await promise;
    assert.equal(result.approved, true);
    assert.equal(clicked, true);
    assert.equal(result.buttonText, "Iniciar pesquisa");
  });

  it("ignora botões desabilitados mesmo que contenham o texto de aprovação", async () => {
    const { document } = setupDOMEnvironment();
    const disabledBtn = document.createElement("button");
    disabledBtn.setAttribute("aria-label", "Start research");
    disabledBtn.setAttribute("disabled", "true");
    document.body.appendChild(disabledBtn);

    // Deve ignorar o desabilitado e atingir timeout de teste
    await assert.rejects(
      async () => {
        await watchAndApprovePlan(document.body, 50, { allowDirectResponse: false });
      },
      { message: "PLAN_APPROVAL_TIMEOUT" }
    );
  });

  it("rejeita com PLAN_APPROVAL_TIMEOUT se o botão não for encontrado dentro do prazo", async () => {
    const { document } = setupDOMEnvironment();
    await assert.rejects(
      async () => {
        await watchAndApprovePlan(document.body, 50, { allowDirectResponse: false });
      },
      { message: "PLAN_APPROVAL_TIMEOUT" }
    );
  });

  it("detecta resposta direta sem card de plano quando indicador de geração aparece no DOM", async () => {
    const { document } = setupDOMEnvironment();
    const promise = watchAndApprovePlan(document.body, 500, { allowDirectResponse: true });

    // Simula surgimento de botão Stop / geração ativa direta
    await new Promise((r) => setTimeout(r, 10));
    const stopBtn = document.createElement("button");
    stopBtn.setAttribute("aria-label", "Stop generating");
    document.body.appendChild(stopBtn);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [stopBtn] }]);

    const result = await promise;
    assert.equal(result.approved, false);
    assert.equal(result.directResponse, true);
    assert.equal(result.buttonText, "DIRECT_GENERATION");
  });

  it("detecta resposta direta de forma síncrona se mensagem do modelo ou stop já estiver presente no início", async () => {
    const { document } = setupDOMEnvironment();
    const msgContent = document.createElement("message-content");
    msgContent.textContent = "Começando a resposta...";
    document.body.appendChild(msgContent);

    const result = await watchAndApprovePlan(document.body, 500, { allowDirectResponse: true });
    assert.equal(result.approved, false);
    assert.equal(result.directResponse, true);
    assert.equal(result.buttonText, "DIRECT_GENERATION");
  });

  it("rejeita com 503_LIMIT_REACHED quando a página exibe mensagem de limite atingido", async () => {
    const { document } = setupDOMEnvironment();
    const promise = watchAndApprovePlan(document.body, 500, { allowDirectResponse: true });

    await new Promise((r) => setTimeout(r, 10));
    const alertEl = document.createElement("div");
    alertEl.setAttribute("role", "alert");
    alertEl.textContent = "Limite atingido para pesquisas hoje.";
    document.body.appendChild(alertEl);
    MockMutationObserver.triggerAll([{ type: "childList", addedNodes: [alertEl] }]);

    await assert.rejects(
      async () => promise,
      {
        name: "Error",
        message: /^503_LIMIT_REACHED:/
      }
    );
  });
});
