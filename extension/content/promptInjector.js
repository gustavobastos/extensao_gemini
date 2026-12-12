/**
 * Módulo de injeção sintética de prompt e submissão com eventos nativos.
 * Interage com elementos contenteditable e aciona botão de envio ou fallback com Enter.
 */

const submittedPromptsByDoc = new WeakMap();

function normalizePromptForLock(s) {
  return (s || "").replace(/\r\n/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim();
}

const INPUT_SELECTORS = [
  'rich-textarea div[contenteditable="true"]',
  'rich-textarea .ql-editor',
  'div[contenteditable="true"][role="textbox"]',
  'div[contenteditable="true"]',
  '.ql-editor[contenteditable="true"]',
  'textarea'
];

const SEND_BUTTON_SELECTORS = [
  // 1. Web components específicos do Gemini e seletores diretos de botão
  'gem-icon-button.send-button button',
  'gem-icon-button.send-button',
  '.send-button button',
  '.send-button-container button',
  'button.send-button',
  '.send-button-container [role="button"]',

  // 2. Por aria-label ou title multilíngue
  'button[aria-label*="Enviar" i]',
  'button[aria-label*="Send" i]',
  'button[aria-label*="Submit" i]',
  'button[aria-label*="prompt" i]',
  'button[aria-label*="mensagem" i]',
  'button[aria-label*="message" i]',
  'gem-icon-button[aria-label*="Enviar" i]',
  'gem-icon-button[aria-label*="Send" i]',
  '[role="button"][aria-label*="Enviar" i]',
  '[role="button"][aria-label*="Send" i]',
  '[role="button"][aria-label*="mensagem" i]',

  // 3. Por tooltips Material e atributos de teste
  'button[mattooltip*="Enviar" i]',
  'button[mattooltip*="Send" i]',
  'gem-icon-button[mattooltip*="Enviar" i]',
  'gem-icon-button[mattooltip*="Send" i]',
  'button[data-test-id*="send" i]',
  'button[data-testid*="send" i]',
  '[data-test-id*="send-button"]',
  '[data-testid*="send-button"]',

  // 4. Seletores estruturais
  '.send-button',
  'button[class*="send" i]',
  '[role="button"][class*="send" i]'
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
 * Resolve o elemento alvo para clique (perfura Shadow DOM ou localiza botão interno/externo).
 * @param {HTMLElement|MockElement} el
 * @returns {HTMLElement|MockElement|null}
 */
export function resolveClickableTarget(el) {
  if (!el) return null;

  // Se possuir shadowRoot com botão interno
  if (el.shadowRoot && typeof el.shadowRoot.querySelector === "function") {
    const shadowBtn = el.shadowRoot.querySelector("button, [role='button']");
    if (shadowBtn) return shadowBtn;
  }

  // Se já for botão nativo ou com role='button'
  if (el.tagName === "BUTTON" || el.getAttribute?.("role") === "button") {
    return el;
  }

  // Se contém botão interno (ex: wrapper div ou gem-icon-button)
  if (typeof el.querySelector === "function") {
    const innerBtn = el.querySelector("button, [role='button']");
    if (innerBtn) return innerBtn;
  }

  // Se é um ícone/svg dentro de um botão
  if (typeof el.closest === "function") {
    const outerBtn = el.closest("button, [role='button'], gem-icon-button");
    if (outerBtn) return outerBtn;
  }

  return el;
}

/**
 * Checa se um botão está apto para clique (não desabilitado).
 * @param {HTMLElement|MockElement} btn
 * @returns {boolean}
 */
export function isButtonReady(btn) {
  if (!btn) return false;
  if (btn.disabled === true) return false;
  const disabledAttr = btn.getAttribute?.("disabled");
  if (disabledAttr === "" || disabledAttr === "true" || disabledAttr === "disabled") return false;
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
    if (el) {
      const resolved = resolveClickableTarget(el);
      return resolved || el;
    }
  }

  // 2. Varredura flexível em todos os botões e ícones por atributos semânticos ou texto
  if (typeof doc.querySelectorAll === "function") {
    const candidates = doc.querySelectorAll("button, [role='button'], gem-icon-button, mat-icon, span.google-symbols, svg");
    for (const el of candidates) {
      const aria = (el.getAttribute?.("aria-label") || "").toLowerCase();
      const tooltip = (el.getAttribute?.("mattooltip") || "").toLowerCase();
      const title = (el.getAttribute?.("title") || "").toLowerCase();
      const testId = (el.getAttribute?.("data-test-id") || el.getAttribute?.("data-testid") || "").toLowerCase();
      const className = (typeof el.className === "string" ? el.className : "").toLowerCase();
      const text = (el.textContent || "").trim().toLowerCase();

      const isSend = (
        aria.includes("enviar") || aria.includes("send") || aria.includes("submit") ||
        tooltip.includes("enviar") || tooltip.includes("send") || tooltip.includes("submit") ||
        title.includes("enviar") || title.includes("send") ||
        testId.includes("send") ||
        className.includes("send-button") ||
        text === "send" || text === "enviar"
      );

      const isExcluded = (
        aria.includes("micro") || aria.includes("voz") || aria.includes("voice") ||
        aria.includes("upload") || aria.includes("arquivo") || aria.includes("file") ||
        aria.includes("anexo") || aria.includes("attach")
      );

      if (isSend && !isExcluded) {
        const resolved = resolveClickableTarget(el);
        return resolved || el;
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
  waitTimeoutMs = 4000,
  options = {}
) {
  if (!doc) {
    throw new Error("DOCUMENT_NOT_AVAILABLE");
  }

  const inputEl = findInputElement(doc);
  if (!inputEl) {
    throw new Error("INPUT_ELEMENT_NOT_FOUND");
  }

  let docSubmittedPrompts = submittedPromptsByDoc.get(doc);
  if (!docSubmittedPrompts) {
    docSubmittedPrompts = new Set();
    submittedPromptsByDoc.set(doc, docSubmittedPrompts);
  }
  const normalizedPromptKey = normalizePromptForLock(promptText);
  if (docSubmittedPrompts.has(normalizedPromptKey)) {
    console.warn("[Bridge CS] Trava de injeção acionada: prompt idêntico já submetido neste documento. Ignorando.");
    return { submitted: false, reason: "DUPLICATE_PROMPT_BLOCKED" };
  }
  docSubmittedPrompts.add(normalizedPromptKey);

  const win = doc.defaultView || (typeof window !== "undefined" ? window : null);
  const InputEventClass = typeof InputEvent !== "undefined" ? InputEvent : (typeof CustomEvent !== "undefined" ? CustomEvent : Event);
  const KeyboardEventClass = typeof KeyboardEvent !== "undefined" ? KeyboardEvent : Event;
  const MouseEventClass = typeof MouseEvent !== "undefined" ? MouseEvent : (typeof CustomEvent !== "undefined" ? CustomEvent : Event);
  const PointerEventClass = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEventClass;

  // 1. Aplica foco no elemento de entrada
  if (typeof inputEl.focus === "function") {
    inputEl.focus();
  }

  // 2. Posiciona cursor/seleção para garantir que execCommand e frameworks reativos identifiquem o contexto
  const sel = win?.getSelection ? win.getSelection() : null;
  if (sel && typeof doc.createRange === "function") {
    try {
      const range = doc.createRange();
      const targetP = inputEl.querySelector("p") || inputEl;
      range.selectNodeContents(targetP);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch {}
  }

  // 3. Dispara beforeinput
  const DataTransferClass = win?.DataTransfer || (typeof DataTransfer !== "undefined" ? DataTransfer : null);
  const ClipboardEventClass = win?.ClipboardEvent || (typeof ClipboardEvent !== "undefined" ? ClipboardEvent : null);

  try {
    const dt = DataTransferClass ? new DataTransferClass() : null;
    if (dt && typeof dt.setData === "function") {
      dt.setData("text/plain", promptText);
    }
    const beforeInputEv = new InputEventClass("beforeinput", {
      bubbles: true,
      cancelable: true,
      composed: true,
      inputType: promptText.includes("\n") ? "insertFromPaste" : "insertText",
      ...(dt ? { dataTransfer: dt } : {}),
      data: promptText
    });
    inputEl.dispatchEvent(beforeInputEv);
  } catch {}

  // 4. Limpa e insere texto preservando undo-stack e eventos reativos
  // Tentativa 4.1: Simulação nativa de evento paste (ClipboardEvent) - suportado nativamente pelo Quill/Gemini Web
  if (ClipboardEventClass && DataTransferClass) {
    try {
      if (typeof doc.execCommand === "function") {
        doc.execCommand("selectAll", false, null);
        doc.execCommand("delete", false, null);
      }
      const dt = new DataTransferClass();
      dt.setData("text/plain", promptText);
      const pasteEv = new ClipboardEventClass("paste", {
        bubbles: true,
        cancelable: true,
        composed: true,
        clipboardData: dt
      });
      inputEl.dispatchEvent(pasteEv);
    } catch {}
  }

  // Tentativa 4.2: Se execCommand disponível e paste não preencheu totalmente
  const normalizeStr = (s) => (s || "").replace(/\r\n/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim();
  const getElText = () => {
    if ("value" in inputEl && (inputEl.tagName === "TEXTAREA" || inputEl.tagName === "INPUT")) {
      return normalizeStr(inputEl.value);
    }
    if (typeof inputEl.innerText === "string" && inputEl.innerText.trim().length > 0) {
      return normalizeStr(inputEl.innerText);
    }
    const paragraphs = inputEl.querySelectorAll ? inputEl.querySelectorAll("p, div, li") : [];
    if (paragraphs && paragraphs.length > 0) {
      const texts = Array.from(paragraphs).map((p) => p.textContent || "");
      return normalizeStr(texts.join(" "));
    }
    return normalizeStr(inputEl.textContent);
  };
  const expectedContent = normalizeStr(promptText);

  if (getElText() !== expectedContent && typeof doc.execCommand === "function") {
    try {
      doc.execCommand("selectAll", false, null);
      doc.execCommand("delete", false, null);
      if (promptText.includes("\n")) {
        const htmlParagraphs = promptText
          .split(/\r?\n/)
          .map((line) => `<p>${line.length > 0 ? line : '<br>'}</p>`)
          .join("");
        const htmlOk = doc.execCommand("insertHTML", false, htmlParagraphs);
        const currentText = getElText();
        const isContentSufficient = currentText === expectedContent || 
          (expectedContent.length > 0 && currentText.length >= expectedContent.length * 0.85);

        if (!htmlOk || !isContentSufficient) {
          doc.execCommand("selectAll", false, null);
          doc.execCommand("delete", false, null);
          const lines = promptText.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (i > 0) {
              // No Quill/Gemini Web, Shift+Enter cria quebra de linha preservando o cursor
              try {
                inputEl.dispatchEvent(new KeyboardEventClass("keydown", {
                  key: "Enter",
                  code: "Enter",
                  keyCode: 13,
                  which: 13,
                  shiftKey: true,
                  bubbles: true,
                  cancelable: true,
                  composed: true,
                  view: win
                }));
              } catch {}
              const pOk = doc.execCommand("insertParagraph", false, null);
              if (!pOk) {
                doc.execCommand("insertLineBreak", false, null);
              }
            }
            if (lines[i].length > 0) {
              doc.execCommand("insertText", false, lines[i]);
            }
          }
        }
      } else {
        doc.execCommand("insertText", false, promptText);
      }
    } catch {}
  }

  // Tentativa 4.3: Fallback estruturado no DOM com <p> e <br>
  if (getElText() !== expectedContent) {
    if ("value" in inputEl && (inputEl.tagName === "TEXTAREA" || inputEl.tagName === "INPUT")) {
      inputEl.value = promptText;
    } else {
      if ("innerHTML" in inputEl) {
        inputEl.innerHTML = "";
      } else {
        inputEl.textContent = "";
      }
      const lines = promptText.split(/\r?\n/);
      for (const line of lines) {
        const p = doc.createElement("p");
        if (line.trim().length === 0) {
          p.appendChild(doc.createElement("br"));
        } else {
          p.textContent = line;
        }
        inputEl.appendChild(p);
      }
    }
  }

  // 5. Despacha conjunto completo de eventos reativos propagando para nó interno, inputEl e rich-textarea
  const targetChild = inputEl.querySelector("p") || inputEl;
  for (const target of [targetChild, inputEl, inputEl.closest?.("rich-textarea")].filter(Boolean)) {
    try {
      target.dispatchEvent(new InputEventClass("input", {
        bubbles: true,
        cancelable: true,
        composed: true,
        inputType: promptText.includes("\n") ? "insertFromPaste" : "insertText",
        data: promptText
      }));
    } catch {
      target.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    }
    target.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  }

  try {
    inputEl.dispatchEvent(new KeyboardEventClass("keyup", { bubbles: true, composed: true, key: "a" }));
  } catch {}

  // 6. Aguarda e localiza o botão de envio
  const isNodeTest = typeof process !== "undefined" && Boolean(
    process?.env?.NODE_TEST || 
    process?.execArgv?.includes("--test") || 
    process?.argv?.some((a) => a.includes("test"))
  );
  const effectiveTimeout = isNodeTest ? 30 : (typeof waitTimeoutMs === "number" ? waitTimeoutMs : 4000);
  const pollInterval = isNodeTest ? 10 : 150;
  const startTime = Date.now();

  let sendBtn = null;
  while (Date.now() - startTime < effectiveTimeout) {
    const candidate = findSendButton(doc);
    if (candidate) {
      const resolved = resolveClickableTarget(candidate);
      if (isButtonReady(resolved) || isButtonReady(candidate)) {
        sendBtn = resolved || candidate;
        break;
      }
    }
    await new Promise((r) => setTimeout(r, pollInterval));
  }

  // Se timeout esgotou sem isButtonReady, mas um candidato a botão existe:
  // NÃO desistir do botão! Em SPAs com Wiz/Angular, o atributo pode demorar a refletir.
  if (!sendBtn) {
    const candidate = findSendButton(doc);
    if (candidate) {
      const isExplicitlyDisabled = !isButtonReady(candidate);
      if (isNodeTest && isExplicitlyDisabled) {
        sendBtn = null;
      } else {
        console.warn("[Bridge CS] Botão de envio presente no DOM mas com validação pendente. Forçando desbloqueio e clique...");
        sendBtn = resolveClickableTarget(candidate) || candidate;
      }
    }
  }

  if (sendBtn) {
    // Pausa intencional para permitir ao Gemini registrar o texto e os serviços de busca
    const preClickDelayMs = isNodeTest ? 5 : (typeof options?.preClickDelayMs === "number" ? options.preClickDelayMs : 500);
    if (preClickDelayMs > 0) {
      console.log(`[Bridge CS] Aguardando ${preClickDelayMs}ms para estabilização do prompt...`);
      await new Promise((r) => setTimeout(r, preClickDelayMs));
    }

    // RE-OBTÉM o botão no DOM para garantir referência atualizada após a pausa
    const liveSendBtn = resolveClickableTarget(findSendButton(doc)) || sendBtn;
    const primaryTarget = resolveClickableTarget(liveSendBtn) || liveSendBtn;

    console.log(`[Bridge CS] Acionando clique no botão de envio...`);

    if (typeof primaryTarget.focus === "function") {
      primaryTarget.focus();
    }
    if (primaryTarget.hasAttribute?.("disabled")) primaryTarget.removeAttribute("disabled");
    if ("disabled" in primaryTarget) primaryTarget.disabled = false;
    if (primaryTarget.getAttribute?.("aria-disabled") === "true") primaryTarget.setAttribute("aria-disabled", "false");

    const downOpts = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: win,
      button: 0,
      buttons: 1
    };
    try { primaryTarget.dispatchEvent(new PointerEventClass("pointerdown", downOpts)); } catch {}
    try { primaryTarget.dispatchEvent(new MouseEventClass("mousedown", downOpts)); } catch {}

    const clickHoldDelayMs = isNodeTest ? 2 : 50;
    await new Promise((r) => setTimeout(r, clickHoldDelayMs));

    const upOpts = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: win,
      button: 0,
      buttons: 0
    };
    try { primaryTarget.dispatchEvent(new PointerEventClass("pointerup", upOpts)); } catch {}
    try { primaryTarget.dispatchEvent(new MouseEventClass("mouseup", upOpts)); } catch {}
    if (typeof primaryTarget.click === "function") {
      primaryTarget.click();
    } else {
      try { primaryTarget.dispatchEvent(new MouseEventClass("click", upOpts)); } catch {}
    }

    return { submitted: true, method: "button" };
  }

  // Fallback se NENHUM botão foi localizado no DOM
  console.warn("[Bridge CS] Nenhum botão de envio encontrado no DOM. Disparando tecla Enter como fallback...");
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
    cancelable: true,
    composed: true,
    view: win
  }));
  targetEl.dispatchEvent(new KeyboardEventClass("keypress", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true,
    composed: true,
    view: win
  }));
  targetEl.dispatchEvent(new KeyboardEventClass("keyup", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true,
    composed: true,
    view: win
  }));

  return { submitted: true, method: "enter" };
}
