/**
 * Testes unitários para o módulo markdownConverter e TurndownService vendorizado.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment } from "./mocks/dom.js";
import { convertToMarkdown, findReportContainer } from "../content/markdownConverter.js";
import { TurndownService } from "../content/vendor/turndown.js";

test("TurndownService: conversão básica de elementos", () => {
  const { document } = setupDOMEnvironment();
  const service = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });

  const container = document.createElement("div");

  const h1 = document.createElement("h1");
  h1.textContent = "Título Principal";
  container.appendChild(h1);

  const p = document.createElement("p");
  p.textContent = "Este é um parágrafo explicativo.";
  container.appendChild(p);

  const md = service.turndown(container);

  assert.match(md, /# Título Principal/);
  assert.match(md, /Este é um parágrafo explicativo\./);
});

test("markdownConverter: conversão estruturada de títulos H1-H6, listas e formatação", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");
  report.classList.add("markdown");

  const h2 = document.createElement("h2");
  h2.textContent = "Metodologia";
  report.appendChild(h2);

  const ul = document.createElement("ul");
  const li1 = document.createElement("li");
  li1.textContent = "Coleta de dados";
  const li2 = document.createElement("li");
  li2.textContent = "Análise semântica";
  ul.appendChild(li1);
  ul.appendChild(li2);
  report.appendChild(ul);

  const md = convertToMarkdown(report);

  assert.match(md, /## Metodologia/);
  assert.match(md, /- Coleta de dados/);
  assert.match(md, /- Análise semântica/);
});

test("markdownConverter: blocos de código fenced com linguagem", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.classList.add("language-python");
  code.textContent = "def hello():\n    return 'world'";
  pre.appendChild(code);
  report.appendChild(pre);

  const md = convertToMarkdown(report);

  assert.match(md, /```python/);
  assert.match(md, /def hello\(\):/);
  assert.match(md, /return 'world'/);
  assert.match(md, /```/);
});

test("markdownConverter: sanitiza e remove botões de ação e lixo de interface", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const p = document.createElement("p");
  p.textContent = "Conteúdo real do relatório.";
  report.appendChild(p);

  // Botão de cópia da UI do Gemini
  const copyBtn = document.createElement("button");
  copyBtn.setAttribute("aria-label", "Copy code");
  copyBtn.textContent = "Copiar";
  report.appendChild(copyBtn);

  // Barra de ações
  const toolbar = document.createElement("div");
  toolbar.setAttribute("role", "toolbar");
  toolbar.textContent = "Ações extras";
  report.appendChild(toolbar);

  const md = convertToMarkdown(report);

  assert.match(md, /Conteúdo real do relatório\./);
  assert.doesNotMatch(md, /Copiar/);
  assert.doesNotMatch(md, /Ações extras/);
});

test("markdownConverter: findReportContainer localiza elementos de resposta", () => {
  const { document } = setupDOMEnvironment();
  const body = document.body;

  const modelResp = document.createElement("model-response");
  modelResp.textContent = "Resposta do modelo";
  body.appendChild(modelResp);

  const found = findReportContainer(body);
  assert.ok(found);
  assert.equal(found.tagName, "MODEL-RESPONSE");
});

test("markdownConverter: trata elemento nulo ou vazio graciosamente", () => {
  assert.equal(convertToMarkdown(null), "");
  assert.equal(convertToMarkdown(undefined), "");
  assert.equal(findReportContainer(null), null);
});
