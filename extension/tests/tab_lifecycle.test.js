import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createChromeMock } from "./mocks/chrome.js";
import { openGeminiTab, closeGeminiTab, isTabOpen } from "../background/tabManager.js";
import { GEMINI_URL } from "../background/config.js";

const chromeMock = createChromeMock();
globalThis.chrome = chromeMock;

beforeEach(() => {
  chromeMock._reset();
});

test("tabManager: openGeminiTab cria aba com URL padrão e active: true", async () => {
  const tab = await openGeminiTab();

  assert.ok(tab);
  assert.ok(tab.id);
  assert.equal(tab.url, GEMINI_URL);
  assert.equal(tab.active, true);

  const tabs = chromeMock.tabs._getTabs();
  assert.equal(tabs.has(tab.id), true);
  assert.equal(tabs.get(tab.id).active, true);
});

test("tabManager: openGeminiTab permite URL customizada e active configurável", async () => {
  const customUrl = "https://gemini.google.com/app/test";
  const tab = await openGeminiTab(customUrl, false);

  assert.equal(tab.url, customUrl);
  assert.equal(tab.active, false);
});

test("tabManager: closeGeminiTab remove a aba existente", async () => {
  const tab = await openGeminiTab();
  const tabId = tab.id;

  assert.equal(await isTabOpen(tabId), true);

  const closed = await closeGeminiTab(tabId);
  assert.equal(closed, true);
  assert.equal(await isTabOpen(tabId), false);
});

test("tabManager: closeGeminiTab trata graciosamente aba inexistente", async () => {
  const closed = await closeGeminiTab(99999);
  assert.equal(closed, false);
});

test("tabManager: isTabOpen retorna false para tabId inválido ou nulo", async () => {
  assert.equal(await isTabOpen(null), false);
  assert.equal(await isTabOpen(undefined), false);
});
