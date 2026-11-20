import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment } from "../tests/mocks/dom.js";
import { isDeepResearchActive, selectDeepResearch } from "../content/toolSelector.js";

describe("toolSelector: Ativação da ferramenta Deep Research", () => {
  beforeEach(() => {
    setupDOMEnvironment("https://gemini.google.com/app");
  });

  it("isDeepResearchActive detecta quando o botão já possui aria-pressed=true", () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Deep Research");
    btn.setAttribute("aria-pressed", "true");
    document.body.appendChild(btn);

    assert.equal(isDeepResearchActive(document), true);
  });

  it("isDeepResearchActive detecta quando chip possui classe active e texto em português", () => {
    const { document } = setupDOMEnvironment();
    const chip = document.createElement("div");
    chip.setAttribute("class", "tool-pill active");
    chip.textContent = "Pesquisa aprofundada";
    document.body.appendChild(chip);

    assert.equal(isDeepResearchActive(document), true);
  });

  it("isDeepResearchActive retorna false quando não está ativo", () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Deep Research");
    document.body.appendChild(btn);

    assert.equal(isDeepResearchActive(document), false);
  });

  it("selectDeepResearch retorna alreadyActive se a ferramenta já estiver ativa", async () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Deep Research");
    btn.setAttribute("aria-pressed", "true");
    document.body.appendChild(btn);

    const result = await selectDeepResearch(document);
    assert.equal(result.success, true);
    assert.equal(result.alreadyActive, true);
  });

  it("selectDeepResearch clica no botão direto com aria-label em inglês", async () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Deep Research");
    let clicked = false;
    btn.addEventListener("click", () => {
      clicked = true;
    });
    document.body.appendChild(btn);

    const result = await selectDeepResearch(document);
    assert.equal(result.success, true);
    assert.equal(clicked, true);
  });

  it("selectDeepResearch clica no botão com texto em português 'Pesquisa aprofundada'", async () => {
    const { document } = setupDOMEnvironment();
    const btn = document.createElement("button");
    btn.textContent = "Pesquisa aprofundada";
    let clicked = false;
    btn.addEventListener("click", () => {
      clicked = true;
    });
    document.body.appendChild(btn);

    const result = await selectDeepResearch(document);
    assert.equal(result.success, true);
    assert.equal(clicked, true);
  });

  it("selectDeepResearch abre menu de ferramentas e clica no item correspondente", async () => {
    const { document } = setupDOMEnvironment();
    const menuBtn = document.createElement("button");
    menuBtn.setAttribute("aria-label", "Tools");
    document.body.appendChild(menuBtn);

    const menuItem = document.createElement("div");
    menuItem.setAttribute("role", "menuitem");
    menuItem.textContent = "Deep Research";
    let clicked = false;
    menuItem.addEventListener("click", () => {
      clicked = true;
    });
    document.body.appendChild(menuItem);

    const result = await selectDeepResearch(document);
    assert.equal(result.success, true);
    assert.equal(clicked, true);
  });

  it("selectDeepResearch retorna erro gracioso TOOL_BUTTON_NOT_FOUND quando nada for encontrado", async () => {
    const { document } = setupDOMEnvironment();
    const result = await selectDeepResearch(document);
    assert.equal(result.success, false);
    assert.equal(result.error, "TOOL_BUTTON_NOT_FOUND");
  });
});
