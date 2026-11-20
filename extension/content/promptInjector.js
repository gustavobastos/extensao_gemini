/**
 * Módulo de injeção sintética de prompt e submissão com eventos nativos.
 * Interage com elementos contenteditable e aciona botão de envio ou fallback com Enter.
 */

const INPUT_SELECTORS = [
  'rich-textarea div[contenteditable="true"]',
  'div[contenteditable="true"][role="textbox"]',
  'div[contenteditable="true"]',
  '.ql-editor[contenteditable="true"]',
  'textarea'
];

const SEND_BUTTON_SELECTORS = [
  'button[aria-label*="Send" i]',
  'button[aria-label*="Enviar" i]',
  '[role="button"][aria-label*="Send" i]',
  '[role="button"][aria-label*="Enviar" i]',
  'button.send-button',
  '.send-button button',
  '.send-button',
  '.send-button-container button',
  'button[mattooltip*="Send" i]',
  'button[mattooltip*="Enviar" i]',
  'button[data-test-id*="send" i]',
  'button[data-testid*="send" i]',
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
 * Checa se um botão está apto para clique (não desabilitado).
 * @param {HTMLElement|MockElement} btn
 * @returns {boolean}
 */
export function isButtonReady(btn) {
  if (!btn) return false;
  if (btn.disabled === true) return false;
  if (btn.getAttribute?.("disabled") !== null && btn.getAttribute?.("disabled") !== undefined) return false;
  if (btn.getAttribute?.("aria-disabled") === "true") return false;
  if (btn.classList && (btn.classList.contains("disabled") || btn.classList.contains("mat-button-disabled"))) return false;
  return true;
}

/**
 * Localiza o botão de envio no DOM com suporte a seletores diretos e varredura semântica.
 * @param {Document} doc
 * @returns {MockElement|HTMLElement|null}
 */
export function findSendButton(doc = typeof document !== "undefined" ? document : null) {
  if (!doc) return null;

  // 1. Busca por seletores diretos
  for (const selector of SEND_BUTTON_SELECTORS) {
    const el = doc.querySelector(selector);
    if (el) return el;
  }

  // 2. Varredura flexível em todos os botões por atributos semânticos
  if (typeof doc.querySelectorAll === "function") {
    const candidates = doc.querySelectorAll("button, [role='button'], mat-icon");
    for (const el of candidates) {
      const aria = (el.getAttribute?.("aria-label") || "").toLowerCase();
      const tooltip = (el.getAttribute?.("mattooltip") || "").toLowerCase();
      const title = (el.getAttribute?.("title") || "").toLowerCase();
      const testId = (el.getAttribute?.("data-test-id") || el.getAttribute?.("data-testid") || "").toLowerCase();
      const className = (typeof el.className === "string" ? el.className : "").toLowerCase();

      const isSend = (
        aria.includes("enviar") || aria.includes("send") || aria.includes("submit") ||
        tooltip.includes("enviar") || tooltip.includes("send") || tooltip.includes("submit") ||
        title.includes("enviar") || title.includes("send") ||
        testId.includes("send") ||
        className.includes("send-button")
      );

      const isExcluded = (
        aria.includes("micro") || aria.includes("voz") || aria.includes("voice") ||
        aria.includes("upload") || aria.includes("arquivo") || aria.includes("file")
      );

      if (isSend && !isExcluded) {
        return el;
      }
    }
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
  try {
    if (typeof doc.execCommand === "function") {
      doc.execCommand("selectAll", false, null);
      doc.execCommand("delete", false, null);
      execSuccess = doc.execCommand("insertText", false, promptText);
    }
  } catch {}

  // Fallback se execCommand não foi executado, falhou ou não preencheu o elemento
  if (!execSuccess || !inputEl.textContent?.trim()) {
    if ("value" in inputEl) {
      inputEl.value = promptText;
    } else {
      inputEl.textContent = promptText;
    }
  }

  // 3. Despacha conjunto completo de eventos reativos (InputEvent, change, keyup)
  const InputEventClass = typeof InputEvent !== "undefined" ? InputEvent : (typeof CustomEvent !== "undefined" ? CustomEvent : Event);
  try {
    const inputEv = new InputEventClass("input", {
      bubbles: true,
      cancelable: true,
      inputType: "insertText",
      data: promptText
    });
    inputEl.dispatchEvent(inputEv);
  } catch {
    inputEl.dispatchEvent(new Event("input", { bubbles: true }));
  }

  inputEl.dispatchEvent(new Event("change", { bubbles: true }));

  const KeyboardEventClass = typeof KeyboardEvent !== "undefined" ? KeyboardEvent : Event;
  try {
    inputEl.dispatchEvent(new KeyboardEventClass("keyup", { bubbles: true, key: "a" }));
  } catch {}

  // 4. Aguarda e localiza o botão de envio habilitado
  const isNodeTest = typeof process !== "undefined" && Boolean(
    process?.env?.NODE_TEST || 
    process?.execArgv?.includes("--test") || 
    process?.argv?.some((a) => a.includes("test"))
  );
  const effectiveTimeout = isNodeTest ? 30 : waitTimeoutMs;
  const pollInterval = isNodeTest ? 10 : 150;
  const startTime = Date.now();

  let sendBtn = null;
  while (Date.now() - startTime < effectiveTimeout) {
    const candidate = findSendButton(doc);
    if (candidate && isButtonReady(candidate)) {
      sendBtn = candidate;
      break;
    }
    await new Promise((r) => setTimeout(r, pollInterval));
  }

  if (sendBtn) {
    // Pausa intencional para permitir ao Gemini registrar o texto e os serviços de busca
    const preClickDelayMs = isNodeTest ? 5 : (typeof options?.preClickDelayMs === "number" ? options.preClickDelayMs : 800);
    if (preClickDelayMs > 0) {
      console.log(`[Bridge CS] Aguardando ${preClickDelayMs}ms para estabilização do prompt...`);
      await new Promise((r) => setTimeout(r, preClickDelayMs));
    }

    // RE-OBTÉM o botão no DOM para garantir referência atualizada após a pausa
    const liveSendBtn = findSendButton(doc) || sendBtn;

    console.log(`[Bridge CS] Acionando clique no botão de envio...`);
    if (typeof liveSendBtn.focus === "function") {
      liveSendBtn.focus();
    }

    const MouseEventClass = typeof MouseEvent !== "undefined" ? MouseEvent : (typeof CustomEvent !== "undefined" ? CustomEvent : Event);
    liveSendBtn.dispatchEvent(new MouseEventClass("pointerdown", { bubbles: true, cancelable: true }));
    liveSendBtn.dispatchEvent(new MouseEventClass("mousedown", { bubbles: true, cancelable: true }));

    const clickHoldDelayMs = isNodeTest ? 2 : 50;
    await new Promise((r) => setTimeout(r, clickHoldDelayMs));

    liveSendBtn.dispatchEvent(new MouseEventClass("pointerup", { bubbles: true, cancelable: true }));
    liveSendBtn.dispatchEvent(new MouseEventClass("mouseup", { bubbles: true, cancelable: true }));
    liveSendBtn.dispatchEvent(new MouseEventClass("click", { bubbles: true, cancelable: true }));

    if (typeof liveSendBtn.click === "function") {
      liveSendBtn.click();
    }

    return { submitted: true, method: "button" };
  }

  // Fallback: Disparo de evento de teclado Enter com foco ativo
  console.warn("[Bridge CS] Botão de envio não habilitado no DOM. Disparando tecla Enter como fallback...");
  const targetEl = (typeof doc.activeElement !== "undefined" && doc.activeElement) ? doc.activeElement : inputEl;
  if (typeof targetEl.focus === "function") {
    targetEl.focus();
  }

  targetEl.dispatchEvent(new KeyboardEventClass("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  }));
  targetEl.dispatchEvent(new KeyboardEventClass("keypress", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  }));
  targetEl.dispatchEvent(new KeyboardEventClass("keyup", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  }));

  return { submitted: true, method: "enter" };
}
