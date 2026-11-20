import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment } from "../tests/mocks/dom.js";
import { checkAuthentication } from "../content/authDetector.js";

describe("authDetector: Verificação de autenticação no Gemini Web", () => {
  beforeEach(() => {
    setupDOMEnvironment("https://gemini.google.com/app");
  });

  it("detecta não autenticado quando redirecionado para accounts.google.com", () => {
    const { document } = setupDOMEnvironment("https://accounts.google.com/signin/v2/identifier");
    const result = checkAuthentication(document, "https://accounts.google.com/signin/v2/identifier");

    assert.equal(result.authenticated, false);
    assert.equal(result.reason, "REDIRECTED_TO_LOGIN");
  });

  it("detecta não autenticado quando botão 'Fazer login' ou link para accounts.google.com está presente", () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    const loginLink = document.createElement("a");
    loginLink.setAttribute("href", "https://accounts.google.com/ServiceLogin");
    loginLink.textContent = "Fazer login";
    document.body.appendChild(loginLink);

    const result = checkAuthentication(document, "https://gemini.google.com/app");
    assert.equal(result.authenticated, false);
    assert.equal(result.reason, "LOGIN_BUTTON_DETECTED");
  });

  it("detecta não autenticado quando botão com aria-label 'Sign in' está presente", () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    const loginBtn = document.createElement("button");
    loginBtn.setAttribute("aria-label", "Sign in to Gemini");
    document.body.appendChild(loginBtn);

    const result = checkAuthentication(document, "https://gemini.google.com/app");
    assert.equal(result.authenticated, false);
    assert.equal(result.reason, "LOGIN_BUTTON_DETECTED");
  });

  it("detecta autenticado quando área de prompt (rich-textarea) está presente", () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    const richTextarea = document.createElement("rich-textarea");
    const inputDiv = document.createElement("div");
    inputDiv.setAttribute("contenteditable", "true");
    richTextarea.appendChild(inputDiv);
    document.body.appendChild(richTextarea);

    const result = checkAuthentication(document, "https://gemini.google.com/app");
    assert.equal(result.authenticated, true);
    assert.equal(result.reason, undefined);
  });

  it("detecta autenticado quando avatar da conta Google está presente", () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    const accountBtn = document.createElement("button");
    accountBtn.setAttribute("aria-label", "Google Account: user@gmail.com");
    document.body.appendChild(accountBtn);

    const result = checkAuthentication(document, "https://gemini.google.com/app");
    assert.equal(result.authenticated, true);
  });

  it("detecta autenticado mesmo quando existem links de gerenciamento de conta Google no cabeçalho", () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    
    // Link de gerenciamento ou alternância de conta comum no menu do avatar
    const accountLink = document.createElement("a");
    accountLink.setAttribute("href", "https://accounts.google.com/SignOutOptions?hl=pt-BR");
    accountLink.textContent = "Sair de todas as contas";
    document.body.appendChild(accountLink);

    // Prompt ativo do Gemini
    const richTextarea = document.createElement("rich-textarea");
    const inputDiv = document.createElement("div");
    inputDiv.setAttribute("contenteditable", "true");
    richTextarea.appendChild(inputDiv);
    document.body.appendChild(richTextarea);

    const result = checkAuthentication(document, "https://gemini.google.com/app");
    assert.equal(result.authenticated, true);
    assert.equal(result.reason, undefined);
  });

  it("detecta não autenticado com PROMPT_AREA_NOT_FOUND se a página estiver em branco/carregando", () => {
    const { document } = setupDOMEnvironment("https://gemini.google.com/app");
    // body vazio sem indicadores
    const result = checkAuthentication(document, "https://gemini.google.com/app");
    assert.equal(result.authenticated, false);
    assert.equal(result.reason, "PROMPT_AREA_NOT_FOUND");
  });
});
