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
 * @returns {Promise<{ submitted: boolean, method: "button" | "enter" }>}
 */
export async function injectAndSubmitPrompt(
  promptText,
  doc = typeof document !== "undefined" ? document : null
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

  // 3. Despacha eventos nativos para sincronizar frameworks reativos (Lit / Angular)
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

  // 4. Localiza o botão de envio
  const sendBtn = findSendButton(doc);
  const isButtonUsable = sendBtn && !sendBtn.disabled && !sendBtn.hasAttribute?.("disabled");

  if (isButtonUsable) {
    sendBtn.click();
    return { submitted: true, method: "button" };
  }

  // Fallback: Disparo de evento de teclado Enter
  const KeyboardEventClass = typeof KeyboardEvent !== "undefined" ? KeyboardEvent : Event;
  const enterEv = new KeyboardEventClass("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    bubbles: true,
    cancelable: true
  });
  inputEl.dispatchEvent(enterEv);

  return { submitted: true, method: "enter" };
}
