import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment } from "../tests/mocks/dom.js";
import {
  findInputElement,
  findSendButton,
  isButtonReady,
  resolveClickableTarget,
  injectAndSubmitPrompt
} from "../content/promptInjector.js";

describe("promptInjector: Injeção sintética de prompt e submissão", () => {
  beforeEach(() => {
    setupDOMEnvironment("https://gemini.google.com/app");
  });

  it("findInputElement localiza div contenteditable dentro de rich-textarea", () => {
    const { document } = setupDOMEnvironment();
    const rich = document.createElement("rich-textarea");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    rich.appendChild(editable);
    document.body.appendChild(rich);

    const found = findInputElement(document);
    assert.equal(found, editable);
  });

  it("findSendButton localiza botão com aria-label Send ou Enviar", () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Enviar mensagem");
    document.body.appendChild(btn);

    const found = findSendButton(document);
    assert.equal(found, btn);
  });

  it("injectAndSubmitPrompt foca, insere texto e clica no botão de envio", async () => {
    const { document } = setupDOMEnvironment();
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    document.body.appendChild(editable);

    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    let sendClicked = false;
    sendBtn.addEventListener("click", () => {
      sendClicked = true;
    });
    document.body.appendChild(sendBtn);

    let inputDispatched = false;
    let changeDispatched = false;
    editable.addEventListener("input", (e) => {
      inputDispatched = true;
      assert.equal(e.data, "Pesquisa IA detalhada");
      assert.equal(e.bubbles, true);
    });
    editable.addEventListener("change", (e) => {
      changeDispatched = true;
      assert.equal(e.bubbles, true);
    });

    const result = await injectAndSubmitPrompt("Pesquisa IA detalhada", document);

    assert.equal(result.submitted, true);
    assert.equal(result.method, "button");
    assert.equal(editable.isFocused, true);
    assert.equal(inputDispatched, true);
    assert.equal(changeDispatched, true);
    assert.equal(sendClicked, true);
    assert.equal(document.executedCommands.some((c) => c.command === "insertText" && c.value === "Pesquisa IA detalhada"), true);
  });

  it("injectAndSubmitPrompt lida corretamente com prompts multilinhas sem descartar linhas", async () => {
    const { document } = setupDOMEnvironment();
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    document.body.appendChild(editable);

    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    document.body.appendChild(sendBtn);

    const multilinePrompt = "Linha 1: Ativos\nAXIA3 9\nCURY3 11\nWEGE3 39";
    const result = await injectAndSubmitPrompt(multilinePrompt, document);

    assert.equal(result.submitted, true);
    assert.equal(result.method, "button");
    const hasInsertHtml = document.executedCommands.some((c) => c.command === "insertHTML");
    const hasInsertText = document.executedCommands.some((c) => c.command === "insertText");
    assert.equal(hasInsertHtml || hasInsertText, true);
  });

  it("injectAndSubmitPrompt recorre ao Enter se o botão de envio estiver desabilitado", async () => {
    const { document } = setupDOMEnvironment();
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    document.body.appendChild(editable);

    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Send prompt");
    sendBtn.setAttribute("disabled", "true");
    document.body.appendChild(sendBtn);

    let enterPressed = false;
    editable.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.keyCode === 13) {
        enterPressed = true;
      }
    });

    const result = await injectAndSubmitPrompt("Outra pesquisa", document);

    assert.equal(result.submitted, true);
    assert.equal(result.method, "enter");
    assert.equal(enterPressed, true);
  });

  it("isButtonReady reconhece aria-disabled e classes de desabilitação", () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    assert.equal(isButtonReady(btn), true);

    btn.setAttribute("aria-disabled", "true");
    assert.equal(isButtonReady(btn), false);

    btn.removeAttribute("aria-disabled");
    btn.setAttribute("disabled", "true");
    assert.equal(isButtonReady(btn), false);

    btn.removeAttribute("disabled");
    btn.classList.add("disabled");
    assert.equal(isButtonReady(btn), false);
  });

  it("findSendButton localiza botão por mattooltip ou varredura semântica", () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("div");
    btn.setAttribute("role", "button");
    btn.setAttribute("mattooltip", "Enviar");
    document.body.appendChild(btn);

    const found = findSendButton(document);
    assert.equal(found, btn);
  });

  it("resolveClickableTarget resolve botão interno dentro de componente ou shadowRoot", () => {
    const { document } = setupDOMEnvironment();
    const host = document.createElement("gem-icon-button");
    const innerBtn = document.createElement("button");
    host.appendChild(innerBtn);
    document.body.appendChild(host);

    const resolved = resolveClickableTarget(host);
    assert.equal(resolved, innerBtn);
  });

  it("findSendButton localiza gem-icon-button.send-button e resolve botão interno", () => {
    const { document } = setupDOMEnvironment();
    const host = document.createElement("gem-icon-button");
    host.classList.add("send-button");
    const innerBtn = document.createElement("button");
    host.appendChild(innerBtn);
    document.body.appendChild(host);

    const found = findSendButton(document);
    assert.equal(found, innerBtn);
  });

  it("injectAndSubmitPrompt lança erro se não encontrar elemento de entrada", async () => {
    const { document } = setupDOMEnvironment();
    await assert.rejects(
      async () => {
        await injectAndSubmitPrompt("Texto", document);
      },
      { message: "INPUT_ELEMENT_NOT_FOUND" }
    );
  });

  it("injectAndSubmitPrompt dispara apenas um evento click mesmo com gem-icon-button wrapper", async () => {
    const { document } = setupDOMEnvironment();

    const richTextarea = document.createElement("rich-textarea");
    const input = document.createElement("div");
    input.setAttribute("contenteditable", "true");
    richTextarea.appendChild(input);

    const gemBtn = document.createElement("gem-icon-button");
    gemBtn.setAttribute("class", "send-button");
    const innerBtn = document.createElement("button");
    innerBtn.setAttribute("aria-label", "Enviar");
    gemBtn.appendChild(innerBtn);

    let clickCount = 0;
    gemBtn.addEventListener("click", () => {
      clickCount++;
    });

    document.body.appendChild(richTextarea);
    document.body.appendChild(gemBtn);

    const res = await injectAndSubmitPrompt("Prompt sem clique duplo", document);
    assert.equal(res.submitted, true);
    assert.equal(res.method, "button");
    assert.equal(clickCount, 1, "Deve disparar exatamente 1 clique com bubbling");
  });

  it("injectAndSubmitPrompt bloqueia segunda submissão do mesmo prompt no mesmo documento", async () => {
    const { document } = setupDOMEnvironment();

    const richTextarea = document.createElement("rich-textarea");
    const input = document.createElement("div");
    input.setAttribute("contenteditable", "true");
    richTextarea.appendChild(input);

    const sendBtn = document.createElement("button");
    sendBtn.setAttribute("aria-label", "Enviar");
    let clickCount = 0;
    sendBtn.addEventListener("click", () => {
      clickCount++;
    });

    document.body.appendChild(richTextarea);
    document.body.appendChild(sendBtn);

    const first = await injectAndSubmitPrompt("Prompt com trava", document);
    const second = await injectAndSubmitPrompt("  Prompt   com   trava ", document);

    assert.equal(first.submitted, true);
    assert.equal(second.submitted, false);
    assert.equal(second.reason, "DUPLICATE_PROMPT_BLOCKED");
    assert.equal(clickCount, 1, "Não deve clicar uma segunda vez para o mesmo prompt");
  });
});
