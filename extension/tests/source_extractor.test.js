/**
 * Testes unitários para o módulo sourceExtractor.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { setupDOMEnvironment } from "./mocks/dom.js";
import { extractSources } from "../content/sourceExtractor.js";

test("sourceExtractor: extrai links válidos com títulos descritivos", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const a1 = document.createElement("a");
  a1.setAttribute("href", "https://arxiv.org/abs/2301.00001");
  a1.textContent = "Paper sobre Transformers";
  report.appendChild(a1);

  const a2 = document.createElement("a");
  a2.setAttribute("href", "https://github.com/fastapi/fastapi");
  a2.setAttribute("title", "Repositório Oficial do FastAPI");
  report.appendChild(a2);

  const sources = extractSources(report);

  assert.equal(sources.length, 2);
  assert.deepEqual(sources[0], {
    titulo: "Paper sobre Transformers",
    url: "https://arxiv.org/abs/2301.00001"
  });
  assert.deepEqual(sources[1], {
    titulo: "Repositório Oficial do FastAPI",
    url: "https://github.com/fastapi/fastapi"
  });
});

test("sourceExtractor: descarte de links inválidos (javascript:, #, mailto:) e URLs internas do Google", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const aJs = document.createElement("a");
  aJs.setAttribute("href", "javascript:void(0)");
  aJs.textContent = "Clique aqui";
  report.appendChild(aJs);

  const aHash = document.createElement("a");
  aHash.setAttribute("href", "#section-2");
  aHash.textContent = "Voltar ao topo";
  report.appendChild(aHash);

  const aGoogle = document.createElement("a");
  aGoogle.setAttribute("href", "https://gemini.google.com/app/help");
  aGoogle.textContent = "Ajuda do Gemini";
  report.appendChild(aGoogle);

  const aAccounts = document.createElement("a");
  aAccounts.setAttribute("href", "https://accounts.google.com/signin");
  aAccounts.textContent = "Login";
  report.appendChild(aAccounts);

  const sources = extractSources(report);
  assert.equal(sources.length, 0);
});

test("sourceExtractor: deduplicação de fontes repetidas por URL canônica", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const a1 = document.createElement("a");
  a1.setAttribute("href", "https://en.wikipedia.org/wiki/Artificial_intelligence");
  a1.textContent = "Artigo Wikipedia";
  report.appendChild(a1);

  const a2 = document.createElement("a");
  a2.setAttribute("href", "https://en.wikipedia.org/wiki/Artificial_intelligence#History");
  a2.textContent = "História da IA na Wikipedia";
  report.appendChild(a2);

  const sources = extractSources(report);

  assert.equal(sources.length, 1);
  assert.equal(sources[0].url, "https://en.wikipedia.org/wiki/Artificial_intelligence");
  assert.equal(sources[0].titulo, "Artigo Wikipedia");
});

test("sourceExtractor: fallback de título quando link não possui texto nem atributos de título", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const a = document.createElement("a");
  a.setAttribute("href", "https://developer.mozilla.org/en-US/docs/Web/API");
  // Sem textContent ou title
  report.appendChild(a);

  const sources = extractSources(report);

  assert.equal(sources.length, 1);
  assert.equal(sources[0].url, "https://developer.mozilla.org/en-US/docs/Web/API");
  assert.equal(sources[0].titulo, "developer.mozilla.org/en-US/docs/Web/API");
});

test("sourceExtractor: trata elemento nulo ou vazio graciosamente", () => {
  assert.deepEqual(extractSources(null), []);
  assert.deepEqual(extractSources(undefined), []);
});

test("sourceExtractor: desenvelopa URLs de redirecionamento do Google para a fonte real", () => {
  const { document } = setupDOMEnvironment();
  const report = document.createElement("div");

  const a = document.createElement("a");
  a.setAttribute("href", "https://www.google.com/url?q=https://infomoney.com.br/carteira-novembro-2026&sa=D&source=editors");
  a.textContent = "InfoMoney Carteira";
  report.appendChild(a);

  const sources = extractSources(report);

  assert.equal(sources.length, 1);
  assert.equal(sources[0].url, "https://infomoney.com.br/carteira-novembro-2026");
  assert.equal(sources[0].titulo, "InfoMoney Carteira");
});
