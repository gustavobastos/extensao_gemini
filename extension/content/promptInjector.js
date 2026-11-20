/**
 * Módulo de injeção sintética de prompt e submissão com eventos nativos.
 * Interage com elementos contenteditable e aciona botão de envio ou fallback com Enter.
 */

const INPUT_SELECTORS = [
  'rich-textarea div[contenteditable="true"]',
  'div[contenteditable="true"]',
  'textarea'
];

const SEND_BUTTON_SELECTORS = [
  'button[aria-label*="Send" i]',
  'button[aria-label*="Enviar" i]',
  'button.send-button',
  '[data-test-id*="send-button"]',
  'button[aria-label*="Submit" i]'
];

/**
 * Localiza o elemento de entrada de texto no DOM.
 * @param {Document} doc
 * @returns {MockElement|HTMLElement|null}
 */
export function findInputElement(doc = typeof document !== "undefined" ? document : null) {
  if (!doc) return null;
  for (const selector of INPUT_SELECTORS) {
    const el = doc.querySelector(selector);
    if (el) return el;
  }
  return null;
}

/**
 * Localiza o botão de envio no DOM.
 * @param {Document} doc
 * @returns {MockElement|HTMLElement|null}
 */
export function findSendButton(doc = typeof document !== "undefined" ? document : null) {
  if (!doc) return null;
  for (const selector of SEND_BUTTON_SELECTORS) {
    const el = doc.querySelector(selector);
    if (el) return el;
  }
  return null;
}

/**
 * Insere sinteticamente o texto do prompt e dispara a submissão.
 * @param {string} promptText Texto do prompt a ser enviado
 * @param {Document} doc
 * @param {number} waitTimeoutMs Tempo máximo para aguardar botão de envio habilitado
 * @param {object} options Opções adicionais de temporização (ex: preClickDelayMs)
 * @returns {Promise<{ submitted: boolean, method: "button" | "enter" }>}
 */
export async function injectAndSubmitPrompt(
  promptText,
  doc = typeof document !== "undefined" ? document : null,
  waitTimeoutMs = 3000,
  options = {}
) {
  if (!doc) {
    throw new Error("DOCUMENT_NOT_AVAILABLE");
  }

  const inputEl = findInputElement(doc);
  if (!inputEl) {
    throw new Error("INPUT_ELEMENT_NOT_FOUND");
  }

  // 1. Aplica foco no elemento de entrada
  if (typeof inputEl.focus === "function") {
    inputEl.focus();
  }

  // 2. Limpa e insere texto preservando undo-stack e eventos reativos
  let execSuccess = false;
  if (typeof doc.execCommand === "function") {
    doc.execCommand("selectAll", false, null);
    doc.execCommand("delete", false, null);
    execSuccess = doc.execCommand("insertText", false, promptText);
  }

  // Fallback se execCommand não foi executado ou falhou
  if (!execSuccess) {
    if ("value" in inputEl) {
      inputEl.value = promptText;
    } else {
      inputEl.textContent = promptText;
    }
  }

  // 3. Despacha eventos nativos para sincronizar frameworks reativos (Lit / Angular / Wiz)
  const InputEventClass = typeof InputEvent !== "undefined" ? InputEvent : (typeof CustomEvent !== "undefined" ? CustomEvent : Event);
  const inputEv = new InputEventClass("input", {
    bubbles: true,
    cancelable: true,
    inputType: "insertText",
    data: promptText
  });
  inputEl.dispatchEvent(inputEv);

  const changeEv = new Event("change", { bubbles: true });
  inputEl.dispatchEvent(changeEv);

  // 4. Aguarda e localiza o botão de envio habilitado
  const isNodeTest = typeof process !== "undefined" && Boolean(
    process?.env?.NODE_TEST || 
    process?.execArgv?.includes("--test") || 
    process?.argv?.some((a) => a.includes("test"))
  );
  const effectiveTimeout = isNodeTest ? 30 : waitTimeoutMs;
  const pollInterval = isNodeTest ? 10 : 200;
  const startTime = Date.now();

  let sendBtn = findSendButton(doc);
  let isButtonUsable = sendBtn && !sendBtn.disabled && !sendBtn.hasAttribute?.("disabled");

  while (!isButtonUsable && (Date.now() - startTime < effectiveTimeout)) {
    await new Promise((r) => setTimeout(r, pollInterval));
    sendBtn = findSendButton(doc);
    isButtonUsable = sendBtn && !sendBtn.disabled && !sendBtn.hasAttribute?.("disabled");
  }

  if (isButtonUsable && sendBtn) {
    // Atraso intencional antes de clicar no botão de busca (ritmo humano e estabilização do prompt no Gemini)
    const preClickDelayMs = isNodeTest ? 5 : (typeof options?.preClickDelayMs === "number" ? options.preClickDelayMs : 1500);
    if (preClickDelayMs > 0) {
      console.log(`[Bridge CS] Desacelerando ritmo: aguardando ${preClickDelayMs}ms antes de acionar a busca...`);
      await new Promise((r) => setTimeout(r, preClickDelayMs));
    }

    // Despacha cadeia de eventos de ponteiro e clique com intervalo humano de pressão
    const MouseEventClass = typeof MouseEvent !== "undefined" ? MouseEvent : (typeof CustomEvent !== "undefined" ? CustomEvent : Event);
    sendBtn.dispatchEvent(new MouseEventClass("pointerdown", { bubbles: true, cancelable: true }));
    sendBtn.dispatchEvent(new MouseEventClass("mousedown", { bubbles: true, cancelable: true }));

    const clickHoldDelayMs = isNodeTest ? 2 : 100;
    await new Promise((r) => setTimeout(r, clickHoldDelayMs));

    sendBtn.dispatchEvent(new MouseEventClass("pointerup", { bubbles: true, cancelable: true }));
    sendBtn.dispatchEvent(new MouseEventClass("mouseup", { bubbles: true, cancelable: true }));
    sendBtn.dispatchEvent(new MouseEventClass("click", { bubbles: true, cancelable: true }));

    if (typeof sendBtn.click === "function") {
      sendBtn.click();
    }
    return { submitted: true, method: "button" };
  }

  // Fallback: Disparo de evento de teclado Enter
  const KeyboardEventClass = typeof KeyboardEvent !== "undefined" ? KeyboardEvent : Event;
  const enterEv = new KeyboardEventClass("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  });
  inputEl.dispatchEvent(enterEv);

  return { submitted: true, method: "enter" };
}
