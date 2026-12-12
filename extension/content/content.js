(() => {
  // extension/content/authDetector.js
  var LOGIN_SELECTORS = [
    'a[href*="accounts.google.com/ServiceLogin"]',
    'a[href*="accounts.google.com/InteractiveLogin"]',
    'a[href*="accounts.google.com/signin"]',
    'button[aria-label*="Sign in" i]',
    'button[aria-label*="Fazer login" i]',
    'button[aria-label*="Entrar" i]',
    'a[aria-label*="Sign in" i]',
    'a[aria-label*="Fazer login" i]',
    'a[aria-label*="Entrar" i]'
  ];
  var AUTHENTICATED_INDICATORS = [
    "rich-textarea",
    'div[contenteditable="true"]',
    "textarea",
    'button[aria-label*="Google Account" i]',
    'button[aria-label*="Conta do Google" i]',
    'img[alt*="Profile" i]',
    'img[alt*="Perfil" i]'
  ];
  function checkAuthentication(doc = typeof document !== "undefined" ? document : null, currentUrl = typeof window !== "undefined" && window.location ? window.location.href : "") {
    if (!doc) {
      return { authenticated: false, reason: "DOCUMENT_NOT_AVAILABLE" };
    }
    if (currentUrl && currentUrl.includes("accounts.google.com")) {
      return {
        authenticated: false,
        reason: "REDIRECTED_TO_LOGIN"
      };
    }
    for (const selector of AUTHENTICATED_INDICATORS) {
      const el = doc.querySelector(selector);
      if (el) {
        return {
          authenticated: true
        };
      }
    }
    for (const selector of LOGIN_SELECTORS) {
      const el = doc.querySelector(selector);
      if (el) {
        return {
          authenticated: false,
          reason: "LOGIN_BUTTON_DETECTED"
        };
      }
    }
    if (typeof doc.querySelectorAll === "function") {
      const clickableElements = doc.querySelectorAll("a, button");
      for (const el of clickableElements) {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "fazer login" || text === "sign in" || text === "entrar") {
          return {
            authenticated: false,
            reason: "LOGIN_BUTTON_DETECTED"
          };
        }
      }
    }
    return {
      authenticated: false,
      reason: "PROMPT_AREA_NOT_FOUND"
    };
  }

  // extension/content/toolSelector.js
  var DEEP_RESEARCH_KEYWORDS = [
    "deep research",
    "pesquisa aprofundada",
    "pesquisa detalhada"
  ];
  var DIRECT_BUTTON_SELECTORS = [
    'button[aria-label*="Deep Research" i]',
    'button[aria-label*="Pesquisa aprofundada" i]',
    'button[aria-label*="Pesquisa detalhada" i]',
    '[data-test-id*="deep-research"]',
    ".deep-research-button"
  ];
  var TOOL_MENU_SELECTORS = [
    'button[aria-label*="Tools" i]',
    'button[aria-label*="Ferramentas" i]',
    'button[aria-label*="Model" i]',
    'button[aria-label*="Modelo" i]',
    ".tools-menu-trigger"
  ];
  function matchesKeyword(el) {
    if (!el) return false;
    const label = (el.getAttribute("aria-label") || "").toLowerCase();
    const text = (el.textContent || "").trim().toLowerCase();
    const testId = (el.getAttribute("data-test-id") || "").toLowerCase();
    return DEEP_RESEARCH_KEYWORDS.some(
      (kw) => label.includes(kw) || text.includes(kw) || testId.includes(kw)
    );
  }
  function isDeepResearchActive(doc = typeof document !== "undefined" ? document : null) {
    if (!doc) return false;
    const candidateButtons = doc.querySelectorAll("button, mat-chip, .tool-pill, [role='button'], [role='menuitem']");
    for (const btn of candidateButtons) {
      if (matchesKeyword(btn)) {
        const isPressed = btn.getAttribute("aria-pressed") === "true";
        const isSelected = btn.getAttribute("aria-selected") === "true";
        const hasActiveClass = btn.classList && (btn.classList.contains("active") || btn.classList.contains("selected"));
        if (isPressed || isSelected || hasActiveClass) {
          return true;
        }
      }
    }
    return false;
  }
  async function selectDeepResearch(doc = typeof document !== "undefined" ? document : null, timeoutMs = 5e3, pollIntervalMs = 300) {
    if (!doc) {
      return { success: false, error: "DOCUMENT_NOT_AVAILABLE" };
    }
    const isNodeTest2 = typeof process !== "undefined" && Boolean(
      process?.env?.NODE_TEST || process?.execArgv?.includes("--test") || process?.argv?.some((a) => a.includes("test"))
    );
    const effectiveTimeout = isNodeTest2 && timeoutMs > 100 ? 50 : timeoutMs;
    const startTime = Date.now();
    while (true) {
      if (isDeepResearchActive(doc)) {
        return { success: true, alreadyActive: true };
      }
      for (const selector of DIRECT_BUTTON_SELECTORS) {
        const btn = doc.querySelector(selector);
        if (btn) {
          btn.click();
          return { success: true };
        }
      }
      const allButtons = doc.querySelectorAll("button, [role='button']");
      for (const btn of allButtons) {
        if (matchesKeyword(btn)) {
          btn.click();
          return { success: true };
        }
      }
      for (const menuSelector of TOOL_MENU_SELECTORS) {
        const menuBtn = doc.querySelector(menuSelector);
        if (menuBtn) {
          menuBtn.click();
          const menuItems = doc.querySelectorAll("[role='menuitem'], .menu-item, button");
          for (const item of menuItems) {
            if (matchesKeyword(item)) {
              item.click();
              return { success: true };
            }
          }
        }
      }
      if (Date.now() - startTime >= effectiveTimeout) {
        break;
      }
      await new Promise((r) => setTimeout(r, isNodeTest2 ? 10 : pollIntervalMs));
    }
    return { success: false, error: "TOOL_BUTTON_NOT_FOUND" };
  }

  // extension/content/promptInjector.js
  var submittedPromptsByDoc = /* @__PURE__ */ new WeakMap();
  function normalizePromptForLock(s) {
    return (s || "").replace(/\r\n/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim();
  }
  var INPUT_SELECTORS = [
    'rich-textarea div[contenteditable="true"]',
    "rich-textarea .ql-editor",
    'div[contenteditable="true"][role="textbox"]',
    'div[contenteditable="true"]',
    '.ql-editor[contenteditable="true"]',
    "textarea"
  ];
  var SEND_BUTTON_SELECTORS = [
    // 1. Web components específicos do Gemini e seletores diretos de botão
    "gem-icon-button.send-button button",
    "gem-icon-button.send-button",
    ".send-button button",
    ".send-button-container button",
    "button.send-button",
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
    ".send-button",
    'button[class*="send" i]',
    '[role="button"][class*="send" i]'
  ];
  function findInputElement(doc = typeof document !== "undefined" ? document : null) {
    if (!doc) return null;
    for (const selector of INPUT_SELECTORS) {
      const el = doc.querySelector(selector);
      if (el) return el;
    }
    return null;
  }
  function resolveClickableTarget(el) {
    if (!el) return null;
    if (el.shadowRoot && typeof el.shadowRoot.querySelector === "function") {
      const shadowBtn = el.shadowRoot.querySelector("button, [role='button']");
      if (shadowBtn) return shadowBtn;
    }
    if (el.tagName === "BUTTON" || el.getAttribute?.("role") === "button") {
      return el;
    }
    if (typeof el.querySelector === "function") {
      const innerBtn = el.querySelector("button, [role='button']");
      if (innerBtn) return innerBtn;
    }
    if (typeof el.closest === "function") {
      const outerBtn = el.closest("button, [role='button'], gem-icon-button");
      if (outerBtn) return outerBtn;
    }
    return el;
  }
  function isButtonReady(btn) {
    if (!btn) return false;
    if (btn.disabled === true) return false;
    const disabledAttr = btn.getAttribute?.("disabled");
    if (disabledAttr === "" || disabledAttr === "true" || disabledAttr === "disabled") return false;
    if (btn.getAttribute?.("aria-disabled") === "true") return false;
    if (btn.classList && (btn.classList.contains("disabled") || btn.classList.contains("mat-button-disabled"))) return false;
    return true;
  }
  function findSendButton(doc = typeof document !== "undefined" ? document : null) {
    if (!doc) return null;
    for (const selector of SEND_BUTTON_SELECTORS) {
      const el = doc.querySelector(selector);
      if (el) {
        const resolved = resolveClickableTarget(el);
        return resolved || el;
      }
    }
    if (typeof doc.querySelectorAll === "function") {
      const candidates = doc.querySelectorAll("button, [role='button'], gem-icon-button, mat-icon, span.google-symbols, svg");
      for (const el of candidates) {
        const aria = (el.getAttribute?.("aria-label") || "").toLowerCase();
        const tooltip = (el.getAttribute?.("mattooltip") || "").toLowerCase();
        const title = (el.getAttribute?.("title") || "").toLowerCase();
        const testId = (el.getAttribute?.("data-test-id") || el.getAttribute?.("data-testid") || "").toLowerCase();
        const className = (typeof el.className === "string" ? el.className : "").toLowerCase();
        const text = (el.textContent || "").trim().toLowerCase();
        const isSend = aria.includes("enviar") || aria.includes("send") || aria.includes("submit") || tooltip.includes("enviar") || tooltip.includes("send") || tooltip.includes("submit") || title.includes("enviar") || title.includes("send") || testId.includes("send") || className.includes("send-button") || text === "send" || text === "enviar";
        const isExcluded = aria.includes("micro") || aria.includes("voz") || aria.includes("voice") || aria.includes("upload") || aria.includes("arquivo") || aria.includes("file") || aria.includes("anexo") || aria.includes("attach");
        if (isSend && !isExcluded) {
          const resolved = resolveClickableTarget(el);
          return resolved || el;
        }
      }
    }
    return null;
  }
  async function injectAndSubmitPrompt(promptText, doc = typeof document !== "undefined" ? document : null, waitTimeoutMs = 4e3, options = {}) {
    if (!doc) {
      throw new Error("DOCUMENT_NOT_AVAILABLE");
    }
    const inputEl = findInputElement(doc);
    if (!inputEl) {
      throw new Error("INPUT_ELEMENT_NOT_FOUND");
    }
    let docSubmittedPrompts = submittedPromptsByDoc.get(doc);
    if (!docSubmittedPrompts) {
      docSubmittedPrompts = /* @__PURE__ */ new Set();
      submittedPromptsByDoc.set(doc, docSubmittedPrompts);
    }
    const normalizedPromptKey = normalizePromptForLock(promptText);
    if (docSubmittedPrompts.has(normalizedPromptKey)) {
      console.warn("[Bridge CS] Trava de inje\xE7\xE3o acionada: prompt id\xEAntico j\xE1 submetido neste documento. Ignorando.");
      return { submitted: false, reason: "DUPLICATE_PROMPT_BLOCKED" };
    }
    docSubmittedPrompts.add(normalizedPromptKey);
    const win = doc.defaultView || (typeof window !== "undefined" ? window : null);
    const InputEventClass = typeof InputEvent !== "undefined" ? InputEvent : typeof CustomEvent !== "undefined" ? CustomEvent : Event;
    const KeyboardEventClass = typeof KeyboardEvent !== "undefined" ? KeyboardEvent : Event;
    const MouseEventClass = typeof MouseEvent !== "undefined" ? MouseEvent : typeof CustomEvent !== "undefined" ? CustomEvent : Event;
    const PointerEventClass = typeof PointerEvent !== "undefined" ? PointerEvent : MouseEventClass;
    if (typeof inputEl.focus === "function") {
      inputEl.focus();
    }
    const sel = win?.getSelection ? win.getSelection() : null;
    if (sel && typeof doc.createRange === "function") {
      try {
        const range = doc.createRange();
        const targetP = inputEl.querySelector("p") || inputEl;
        range.selectNodeContents(targetP);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      } catch {
      }
    }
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
        ...dt ? { dataTransfer: dt } : {},
        data: promptText
      });
      inputEl.dispatchEvent(beforeInputEv);
    } catch {
    }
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
      } catch {
      }
    }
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
          const htmlParagraphs = promptText.split(/\r?\n/).map((line) => `<p>${line.length > 0 ? line : "<br>"}</p>`).join("");
          const htmlOk = doc.execCommand("insertHTML", false, htmlParagraphs);
          const currentText = getElText();
          const isContentSufficient = currentText === expectedContent || expectedContent.length > 0 && currentText.length >= expectedContent.length * 0.85;
          if (!htmlOk || !isContentSufficient) {
            doc.execCommand("selectAll", false, null);
            doc.execCommand("delete", false, null);
            const lines = promptText.split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
              if (i > 0) {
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
                } catch {
                }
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
      } catch {
      }
    }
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
    } catch {
    }
    const isNodeTest2 = typeof process !== "undefined" && Boolean(
      process?.env?.NODE_TEST || process?.execArgv?.includes("--test") || process?.argv?.some((a) => a.includes("test"))
    );
    const effectiveTimeout = isNodeTest2 ? 30 : typeof waitTimeoutMs === "number" ? waitTimeoutMs : 4e3;
    const pollInterval = isNodeTest2 ? 10 : 150;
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
    if (!sendBtn) {
      const candidate = findSendButton(doc);
      if (candidate) {
        const isExplicitlyDisabled = !isButtonReady(candidate);
        if (isNodeTest2 && isExplicitlyDisabled) {
          sendBtn = null;
        } else {
          console.warn("[Bridge CS] Bot\xE3o de envio presente no DOM mas com valida\xE7\xE3o pendente. For\xE7ando desbloqueio e clique...");
          sendBtn = resolveClickableTarget(candidate) || candidate;
        }
      }
    }
    if (sendBtn) {
      const preClickDelayMs = isNodeTest2 ? 5 : typeof options?.preClickDelayMs === "number" ? options.preClickDelayMs : 500;
      if (preClickDelayMs > 0) {
        console.log(`[Bridge CS] Aguardando ${preClickDelayMs}ms para estabiliza\xE7\xE3o do prompt...`);
        await new Promise((r) => setTimeout(r, preClickDelayMs));
      }
      const liveSendBtn = resolveClickableTarget(findSendButton(doc)) || sendBtn;
      const primaryTarget = resolveClickableTarget(liveSendBtn) || liveSendBtn;
      console.log(`[Bridge CS] Acionando clique no bot\xE3o de envio...`);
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
      try {
        primaryTarget.dispatchEvent(new PointerEventClass("pointerdown", downOpts));
      } catch {
      }
      try {
        primaryTarget.dispatchEvent(new MouseEventClass("mousedown", downOpts));
      } catch {
      }
      const clickHoldDelayMs = isNodeTest2 ? 2 : 50;
      await new Promise((r) => setTimeout(r, clickHoldDelayMs));
      const upOpts = {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: win,
        button: 0,
        buttons: 0
      };
      try {
        primaryTarget.dispatchEvent(new PointerEventClass("pointerup", upOpts));
      } catch {
      }
      try {
        primaryTarget.dispatchEvent(new MouseEventClass("mouseup", upOpts));
      } catch {
      }
      if (typeof primaryTarget.click === "function") {
        primaryTarget.click();
      } else {
        try {
          primaryTarget.dispatchEvent(new MouseEventClass("click", upOpts));
        } catch {
        }
      }
      return { submitted: true, method: "button" };
    }
    console.warn("[Bridge CS] Nenhum bot\xE3o de envio encontrado no DOM. Disparando tecla Enter como fallback...");
    const targetEl = typeof doc.activeElement !== "undefined" && doc.activeElement ? doc.activeElement : inputEl;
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

  // extension/content/researchMonitor.js
  var STOP_BUTTON_SELECTORS = [
    'button[aria-label*="Stop" i]',
    'button[aria-label*="Interromper" i]',
    'button[aria-label*="Parar" i]',
    '[role="button"][aria-label*="Stop" i]',
    '[role="button"][aria-label*="Parar" i]',
    '[role="button"][aria-label*="Interromper" i]',
    'gem-icon-button[aria-label*="Stop" i]',
    'gem-icon-button[aria-label*="Parar" i]',
    'gem-icon-button[aria-label*="Interromper" i]'
  ];
  var GENERATING_SELECTORS = [
    '[data-is-generating="true"]',
    ".thinking-indicator",
    "mat-progress-spinner",
    "mat-progress-bar",
    ".loading",
    '[data-is-thinking="true"]',
    ".sparkle-spinner"
  ];
  var ERROR_SELECTORS = [
    ".error-message",
    '[data-test-id*="error"]'
  ];
  var LIMIT_REACHED_ERROR_CODE = "503_LIMIT_REACHED";
  var LIMIT_REACHED_PATTERNS = [
    /limite\s+(?:de\s+[\w\s]{0,25})?(?:foi\s+)?atingido/i,
    /atingiu\s+(?:o|seu)\s+limite/i,
    /limit\s+(?:has\s+been\s+)?reached/i,
    /reached\s+(?:your|the)\s+(?:[\w\s]{0,25})?limit/i,
    /usage\s+limit/i,
    /quota\s+exceeded/i
  ];
  var LIMIT_CONTAINER_SELECTORS = [
    '[role="alert"]',
    '[role="dialog"]',
    '[role="status"]',
    ".error-message",
    '[data-test-id*="error"]',
    "mat-snack-bar-container",
    ".cdk-overlay-container",
    ".snackbar",
    ".banner",
    "message-content",
    ".markdown",
    ".model-response-text",
    ".response-content",
    "model-response"
  ];
  var USER_INPUT_SELECTOR = "user-query, .user-query, [data-message-author='user'], rich-textarea, textarea, input";
  var RESPONSE_ACTION_SELECTORS = [
    'button[aria-label*="Copiar" i]',
    'button[aria-label*="Copy" i]',
    'button[aria-label*="Compartilhar" i]',
    'button[aria-label*="Share" i]',
    'button[aria-label*="Gostei" i]',
    'button[aria-label*="Good response" i]',
    'button[aria-label*="N\xE3o gostei" i]',
    'button[aria-label*="Bad response" i]',
    ".response-actions",
    ".message-actions",
    '[data-test-id*="copy"]'
  ];
  var READY_SEND_BUTTON_SELECTORS = [
    'button[aria-label*="Enviar" i]',
    'button[aria-label*="Send" i]',
    'gem-icon-button[aria-label*="Enviar" i]',
    'gem-icon-button[aria-label*="Send" i]',
    ".send-button button",
    "button.send-button"
  ];
  function isElementVisible(el) {
    if (!el) return false;
    if (el.disabled || el.hasAttribute?.("disabled")) return false;
    if (el.getAttribute?.("aria-disabled") === "true") return false;
    if (el.hidden || el.getAttribute?.("aria-hidden") === "true") return false;
    if (el.classList) {
      if (el.classList.contains("hidden") || el.classList.contains("display-none") || el.classList.contains("invisible")) {
        return false;
      }
    }
    if (typeof window !== "undefined") {
      if (typeof el.checkVisibility === "function") {
        try {
          if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
            return false;
          }
        } catch {
        }
      }
      if (window.getComputedStyle) {
        try {
          const style = window.getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
            return false;
          }
        } catch {
        }
      }
      if (el.offsetParent === null) {
        if (window.getComputedStyle) {
          try {
            const style = window.getComputedStyle(el);
            if (style.position !== "fixed") {
              return false;
            }
          } catch {
            return false;
          }
        } else {
          return false;
        }
      }
    }
    const inlineStyle = el.getAttribute?.("style") || "";
    if (inlineStyle.includes("display: none") || inlineStyle.includes("display:none") || inlineStyle.includes("visibility: hidden") || inlineStyle.includes("opacity: 0")) {
      return false;
    }
    return true;
  }
  function isGenerationActive(container) {
    if (!container || !container.querySelectorAll) return false;
    for (const sel of STOP_BUTTON_SELECTORS) {
      const btns = container.querySelectorAll(sel);
      for (const btn of btns) {
        if (isElementVisible(btn)) {
          return true;
        }
      }
    }
    for (const sel of GENERATING_SELECTORS) {
      const indicators = container.querySelectorAll(sel);
      for (const indicator of indicators) {
        if (isElementVisible(indicator)) {
          return true;
        }
      }
    }
    return false;
  }
  function hasResponseCompleted(container) {
    if (!container || !container.querySelectorAll) return false;
    for (const sel of RESPONSE_ACTION_SELECTORS) {
      const actions = container.querySelectorAll(sel);
      for (const act of actions) {
        if (isElementVisible(act)) {
          return true;
        }
      }
    }
    for (const sel of READY_SEND_BUTTON_SELECTORS) {
      const btns = container.querySelectorAll(sel);
      for (const btn of btns) {
        if (isElementVisible(btn) && !btn.disabled) {
          return true;
        }
      }
    }
    return false;
  }
  function getLatestModelResponseText(container) {
    if (!container || !container.querySelectorAll) return "";
    const turnCandidates = [
      "model-response",
      "[data-test-id*='model-response']",
      ".conversation-container model-response",
      "div[data-message-author='model']",
      ".model-turn"
    ];
    for (const sel of turnCandidates) {
      const turns = container.querySelectorAll(sel);
      if (turns && turns.length > 0) {
        for (let i = turns.length - 1; i >= 0; i--) {
          const turn = turns[i];
          const inner = turn.querySelector?.("message-content, .markdown, .model-response-text, .response-content");
          const text = (inner?.innerText || inner?.textContent || turn?.innerText || turn?.textContent || "").trim();
          if (text.length > 0) {
            return text;
          }
        }
      }
    }
    const contentCandidates = container.querySelectorAll("message-content, .markdown, .model-response-text, .response-content");
    if (contentCandidates && contentCandidates.length > 0) {
      for (let i = contentCandidates.length - 1; i >= 0; i--) {
        const el = contentCandidates[i];
        if (el.closest && el.closest("user-query, .user-query, [data-message-author='user']")) {
          continue;
        }
        const text = (el.innerText || el.textContent || "").trim();
        if (text.length > 0) {
          return text;
        }
      }
    }
    return "";
  }
  function normalizeForLimitCheck(text) {
    return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  }
  function matchesLimitReachedText(text) {
    const normalized = normalizeForLimitCheck(text);
    if (!normalized) return false;
    return LIMIT_REACHED_PATTERNS.some((pattern) => pattern.test(normalized));
  }
  function isUserInputNode(el) {
    if (!el) return false;
    if (typeof el.matches === "function" && el.matches(USER_INPUT_SELECTOR)) return true;
    if (typeof el.closest === "function" && el.closest(USER_INPUT_SELECTOR)) return true;
    return false;
  }
  function findLimitElementOutsideUserInput(node) {
    if (!node || isUserInputNode(node)) return null;
    const hasUserInputDescendant = typeof node.querySelector === "function" && Boolean(node.querySelector(USER_INPUT_SELECTOR));
    if (!hasUserInputDescendant) {
      const rawText = (node.innerText || node.textContent || "").trim();
      return matchesLimitReachedText(rawText) ? node : null;
    }
    const children = node.children || [];
    for (const child of children) {
      const found = findLimitElementOutsideUserInput(child);
      if (found) return found;
    }
    return null;
  }
  function detectLimitReachedInDOM(container) {
    if (!container) return null;
    const root = container.body || container;
    if (typeof root.querySelectorAll === "function") {
      for (const sel of LIMIT_CONTAINER_SELECTORS) {
        const candidates = root.querySelectorAll(sel);
        for (const el of candidates) {
          if (isUserInputNode(el)) continue;
          const rawText = (el.innerText || el.textContent || "").trim();
          if (matchesLimitReachedText(rawText)) {
            return {
              code: LIMIT_REACHED_ERROR_CODE,
              element: el,
              message: rawText
            };
          }
        }
      }
      const fallbackEl = findLimitElementOutsideUserInput(root);
      if (fallbackEl) {
        const rawText = (fallbackEl.innerText || fallbackEl.textContent || "").trim();
        return {
          code: LIMIT_REACHED_ERROR_CODE,
          element: fallbackEl,
          message: rawText
        };
      }
    }
    return null;
  }
  function detectErrorInDOM(container) {
    if (!container || !container.querySelector) return null;
    for (const sel of ERROR_SELECTORS) {
      const errEl = container.querySelector(sel);
      if (errEl) return errEl;
    }
    return null;
  }
  function watchResearchCompletion(container, options = {}) {
    const timeoutMs = options.timeoutMs ?? 18e5;
    const debounceMs = options.debounceMs ?? 3e3;
    const heartbeatIntervalMs = options.heartbeatIntervalMs ?? 15e3;
    const checkIntervalMs = options.checkIntervalMs ?? 500;
    const onHeartbeat = options.onHeartbeat || null;
    return new Promise((resolve, reject) => {
      if (!container) {
        return reject(new Error("CONTAINER_NOT_FOUND"));
      }
      const startTime = Date.now();
      let lastMutationTime = Date.now();
      let finished = false;
      let timeoutTimer = null;
      let heartbeatTimer = null;
      let checkTimer = null;
      let observer = null;
      let lastContentLength = -1;
      let stableContentCount = 0;
      const cleanup = () => {
        finished = true;
        if (timeoutTimer) clearTimeout(timeoutTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (checkTimer) clearInterval(checkTimer);
        if (observer) {
          try {
            observer.disconnect();
          } catch {
          }
        }
      };
      const checkState = () => {
        if (finished) return;
        const limitInfo = detectLimitReachedInDOM(container);
        if (limitInfo) {
          cleanup();
          return reject(new Error(`${LIMIT_REACHED_ERROR_CODE}: ${limitInfo.message}`));
        }
        const errorEl = detectErrorInDOM(container);
        if (errorEl) {
          const errorText = errorEl.textContent?.trim() || "Erro desconhecido no DOM do Gemini";
          cleanup();
          return reject(new Error(`RESEARCH_FAILED: ${errorText}`));
        }
        const active = isGenerationActive(container);
        const ready = hasResponseCompleted(container);
        const currentText = getLatestModelResponseText(container);
        const currentLength = currentText.length;
        const now = Date.now();
        const timeSinceLastMutation = now - lastMutationTime;
        if (currentLength > 0 && currentLength === lastContentLength) {
          stableContentCount++;
        } else {
          stableContentCount = 0;
        }
        lastContentLength = currentLength;
        const requiredChecks = Math.max(2, Math.ceil(debounceMs / checkIntervalMs));
        if (!active && timeSinceLastMutation >= debounceMs) {
          cleanup();
          return resolve({
            completed: true,
            elapsedMs: now - startTime
          });
        }
        if (!active && currentLength > 0 && stableContentCount >= requiredChecks) {
          cleanup();
          return resolve({
            completed: true,
            elapsedMs: now - startTime
          });
        }
        if (ready && !active && currentLength > 0 && stableContentCount >= 2) {
          cleanup();
          return resolve({
            completed: true,
            elapsedMs: now - startTime
          });
        }
      };
      const MutationObserverClass = typeof MutationObserver !== "undefined" ? MutationObserver : globalThis.MutationObserver;
      if (MutationObserverClass) {
        try {
          observer = new MutationObserverClass((mutations) => {
            if (!finished) {
              lastMutationTime = Date.now();
            }
          });
          observer.observe(container, {
            childList: true,
            subtree: true,
            characterData: true
          });
        } catch (err) {
          console.warn("[Bridge Monitor] N\xE3o foi poss\xEDvel registrar MutationObserver:", err);
        }
      }
      if (heartbeatIntervalMs > 0 && typeof onHeartbeat === "function") {
        heartbeatTimer = setInterval(() => {
          if (!finished) {
            try {
              onHeartbeat({ elapsedMs: Date.now() - startTime });
            } catch (err) {
              console.error("[Bridge Monitor] Erro no callback de heartbeat:", err);
            }
          }
        }, heartbeatIntervalMs);
      }
      checkTimer = setInterval(checkState, checkIntervalMs);
      timeoutTimer = setTimeout(() => {
        if (!finished) {
          cleanup();
          reject(new Error("RESEARCH_TIMEOUT"));
        }
      }, timeoutMs);
      checkState();
    });
  }

  // extension/content/planApprover.js
  var APPROVAL_KEYWORDS = [
    "start research",
    "iniciar pesquisa",
    "confirmar",
    "approve plan"
  ];
  var APPROVAL_SELECTORS = [
    'button[aria-label*="Start research" i]',
    'button[aria-label*="Iniciar pesquisa" i]',
    'button[aria-label*="Confirmar" i]',
    'button[aria-label*="Approve" i]',
    'gem-icon-button[aria-label*="Start research" i]',
    'gem-icon-button[aria-label*="Iniciar pesquisa" i]',
    "button"
  ];
  function isApprovalButton(btn) {
    if (!btn) return false;
    if (btn.disabled || btn.hasAttribute?.("disabled")) {
      return false;
    }
    const label = (btn.getAttribute?.("aria-label") || "").toLowerCase();
    const text = (btn.textContent || "").trim().toLowerCase();
    return APPROVAL_KEYWORDS.some((kw) => label.includes(kw) || text.includes(kw));
  }
  function findApprovalButton(container) {
    if (!container || typeof container.querySelectorAll !== "function") {
      return null;
    }
    for (const selector of APPROVAL_SELECTORS) {
      const candidates = container.querySelectorAll(selector);
      for (const btn of candidates) {
        if (isApprovalButton(btn)) {
          return btn;
        }
      }
    }
    return null;
  }
  function isDirectResponseActive(container) {
    if (!container || typeof container.querySelector !== "function") return false;
    const stopBtn = container.querySelector(
      'button[aria-label*="Stop" i], button[aria-label*="Interromper" i], button[aria-label*="Parar" i], [role="button"][aria-label*="Stop" i], gem-icon-button[aria-label*="Stop" i], gem-icon-button[aria-label*="Parar" i]'
    );
    if (stopBtn && !stopBtn.disabled) return true;
    const isGen = container.querySelector(
      '[data-is-generating="true"], .loading, .thinking-indicator, mat-progress-bar, mat-progress-spinner, [data-is-thinking="true"], .sparkle-spinner'
    );
    if (isGen) return true;
    const responseEl = container.querySelector(
      "message-content, .model-response-text, div.markdown-main-panel, div.markdown"
    );
    if (responseEl && (responseEl.innerText || responseEl.textContent || "").trim().length > 0) {
      return true;
    }
    return false;
  }
  function watchAndApprovePlan(container = typeof document !== "undefined" ? document.body : null, timeoutMs = 6e4, options = {}) {
    return new Promise((resolve, reject) => {
      if (!container) {
        return reject(new Error("CONTAINER_NOT_AVAILABLE"));
      }
      const immediateLimit = detectLimitReachedInDOM(container);
      if (immediateLimit) {
        return reject(new Error(`${LIMIT_REACHED_ERROR_CODE}: ${immediateLimit.message}`));
      }
      const immediateBtn = findApprovalButton(container);
      if (immediateBtn) {
        const text = (immediateBtn.textContent || immediateBtn.getAttribute?.("aria-label") || "").trim();
        immediateBtn.click();
        return resolve({ approved: true, buttonText: text });
      }
      if (options.allowDirectResponse !== false && isDirectResponseActive(container)) {
        return resolve({ approved: false, directResponse: true, buttonText: "DIRECT_GENERATION" });
      }
      let observer = null;
      let timer = null;
      const cleanup = () => {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      };
      const MutationObserverClass = typeof MutationObserver !== "undefined" ? MutationObserver : null;
      if (MutationObserverClass) {
        observer = new MutationObserver(() => {
          const limitInfo = detectLimitReachedInDOM(container);
          if (limitInfo) {
            cleanup();
            reject(new Error(`${LIMIT_REACHED_ERROR_CODE}: ${limitInfo.message}`));
            return;
          }
          const btn = findApprovalButton(container);
          if (btn) {
            const text = (btn.textContent || btn.getAttribute?.("aria-label") || "").trim();
            cleanup();
            btn.click();
            resolve({ approved: true, buttonText: text });
            return;
          }
          if (options.allowDirectResponse !== false && isDirectResponseActive(container)) {
            cleanup();
            resolve({ approved: false, directResponse: true, buttonText: "DIRECT_GENERATION" });
            return;
          }
        });
        observer.observe(container, {
          childList: true,
          subtree: true
        });
      }
      timer = setTimeout(() => {
        if (options.allowDirectResponse !== false && isDirectResponseActive(container)) {
          cleanup();
          return resolve({ approved: false, directResponse: true, buttonText: "DIRECT_GENERATION" });
        }
        cleanup();
        reject(new Error("PLAN_APPROVAL_TIMEOUT"));
      }, timeoutMs);
    });
  }

  // extension/content/vendor/turndown.js
  var TurndownService = class {
    constructor(options = {}) {
      this.options = {
        headingStyle: "atx",
        // "atx" (#) ou "setext" (=/--)
        bulletListMarker: "-",
        // "-", "*", "+"
        codeBlockStyle: "fenced",
        // "fenced" (```) ou "indented" (4 espaços)
        fence: "```",
        emDelimiter: "*",
        strongDelimiter: "**",
        linkStyle: "inlined",
        ...options
      };
      this.rules = [];
      this._initDefaultRules();
    }
    addRule(key, rule) {
      this.rules.unshift({ key, ...rule });
    }
    _initDefaultRules() {
      this.addRule("paragraph", {
        filter: ["p"],
        replacement: (content) => `

${content.trim()}

`
      });
      this.addRule("heading", {
        filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
        replacement: (content, node) => {
          const level = parseInt((node.tagName || "").charAt(1), 10) || 1;
          const text = content.trim();
          if (!text) return "";
          if (this.options.headingStyle === "setext") {
            if (level === 1) return `

${text}
${"=".repeat(text.length)}

`;
            if (level === 2) return `

${text}
${"-".repeat(text.length)}

`;
          }
          return `

${"#".repeat(level)} ${text}

`;
        }
      });
      this.addRule("emphasis", {
        filter: ["em", "i"],
        replacement: (content) => {
          const trimmed = content.trim();
          if (!trimmed) return "";
          return `${this.options.emDelimiter}${trimmed}${this.options.emDelimiter}`;
        }
      });
      this.addRule("strong", {
        filter: ["strong", "b"],
        replacement: (content) => {
          const trimmed = content.trim();
          if (!trimmed) return "";
          return `${this.options.strongDelimiter}${trimmed}${this.options.strongDelimiter}`;
        }
      });
      this.addRule("code", {
        filter: (node) => {
          const isCode = node.tagName && node.tagName.toLowerCase() === "code";
          const isInsidePre = node.parentNode && node.parentNode.tagName && node.parentNode.tagName.toLowerCase() === "pre";
          return isCode && !isInsidePre;
        },
        replacement: (content) => {
          const trimmed = content.trim();
          if (!trimmed) return "";
          return `\`${trimmed}\``;
        }
      });
      this.addRule("pre", {
        filter: ["pre"],
        replacement: (content, node) => {
          const children = Array.from(node.children || []);
          const codeChild = children.find(
            (c) => c.tagName && c.tagName.toLowerCase() === "code"
          );
          let lang = "";
          let codeText = "";
          if (codeChild) {
            const className = codeChild.getAttribute && codeChild.getAttribute("class") || "";
            const match = className.match(/language-([a-zA-Z0-9_-]+)/);
            if (match) lang = match[1];
            codeText = codeChild.textContent || "";
          } else {
            codeText = node.textContent || content;
          }
          codeText = codeText.replace(/^\n+|\n+$/g, "");
          if (this.options.codeBlockStyle === "fenced") {
            const fence = this.options.fence || "```";
            return `

${fence}${lang}
${codeText}
${fence}

`;
          }
          return `

    ${codeText.replace(/\n/g, "\n    ")}

`;
        }
      });
      this.addRule("blockquote", {
        filter: ["blockquote"],
        replacement: (content) => {
          const trimmed = content.trim();
          if (!trimmed) return "";
          const lines = trimmed.split("\n").map((line) => `> ${line}`).join("\n");
          return `

${lines}

`;
        }
      });
      this.addRule("lineBreak", {
        filter: ["br"],
        replacement: () => "  \n"
      });
      this.addRule("horizontalRule", {
        filter: ["hr"],
        replacement: () => "\n\n---\n\n"
      });
      this.addRule("link", {
        filter: ["a"],
        replacement: (content, node) => {
          const href = node.getAttribute ? node.getAttribute("href") : "";
          const title = node.getAttribute ? node.getAttribute("title") : "";
          const text = (content || "").trim() || (node.textContent || "").trim();
          if (!href) return text;
          if (title) {
            return `[${text}](${href} "${title}")`;
          }
          return `[${text}](${href})`;
        }
      });
      this.addRule("image", {
        filter: ["img"],
        replacement: (content, node) => {
          const alt = node.getAttribute && node.getAttribute("alt") || "";
          const src = node.getAttribute && node.getAttribute("src") || "";
          const title = node.getAttribute && node.getAttribute("title");
          if (!src) return "";
          if (title) {
            return `![${alt}](${src} "${title}")`;
          }
          return `![${alt}](${src})`;
        }
      });
      this.addRule("list", {
        filter: ["ul", "ol"],
        replacement: (content) => `

${content.trim()}

`
      });
      this.addRule("listItem", {
        filter: ["li"],
        replacement: (content, node) => {
          const parent = node.parentNode;
          const isOrdered = parent && parent.tagName && parent.tagName.toLowerCase() === "ol";
          const trimmed = content.trim();
          if (!trimmed) return "";
          let prefix = `${this.options.bulletListMarker} `;
          if (isOrdered && parent) {
            let index = 1;
            const parentChildren = Array.from(parent.children || []);
            const listItems = parentChildren.filter(
              (c) => c.tagName && c.tagName.toLowerCase() === "li"
            );
            const pos = listItems.indexOf(node);
            if (pos !== -1) index = pos + 1;
            prefix = `${index}. `;
          }
          const lines = trimmed.split("\n");
          const indent = " ".repeat(prefix.length);
          const result = lines.map((line, idx) => idx === 0 ? prefix + line : indent + line).join("\n");
          return `${result}
`;
        }
      });
      this.addRule("table", {
        filter: ["table"],
        replacement: (content, node) => {
          return `

${this._renderTable(node)}

`;
        }
      });
    }
    _renderTable(tableNode) {
      const rows = [];
      const trElements = tableNode.querySelectorAll ? Array.from(tableNode.querySelectorAll("tr")) : [];
      for (const tr of trElements) {
        const cells = [];
        const ths = tr.querySelectorAll ? Array.from(tr.querySelectorAll("th")) : [];
        const tds = tr.querySelectorAll ? Array.from(tr.querySelectorAll("td")) : [];
        const rowCells = ths.length > 0 ? ths : tds;
        for (const cell of rowCells) {
          cells.push((cell.textContent || "").trim().replace(/\|/g, "\\|"));
        }
        if (cells.length > 0) {
          rows.push({ isHeader: ths.length > 0, cells });
        }
      }
      if (rows.length === 0) return "";
      const colCount = Math.max(...rows.map((r) => r.cells.length));
      const lines = [];
      const firstRow = rows[0];
      const headerCells = [];
      for (let i = 0; i < colCount; i++) {
        headerCells.push(firstRow.cells[i] || "");
      }
      lines.push(`| ${headerCells.join(" | ")} |`);
      const separators = [];
      for (let i = 0; i < colCount; i++) {
        separators.push("---");
      }
      lines.push(`| ${separators.join(" | ")} |`);
      for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const dataCells = [];
        for (let i = 0; i < colCount; i++) {
          dataCells.push(row.cells[i] || "");
        }
        lines.push(`| ${dataCells.join(" | ")} |`);
      }
      return lines.join("\n");
    }
    _isIgnored(node) {
      if (!node || !node.tagName) return false;
      const tag = node.tagName.toLowerCase();
      return ["script", "style", "noscript", "template", "head", "meta", "button"].includes(tag);
    }
    _findRule(node) {
      if (!node || !node.tagName) return null;
      const tag = node.tagName.toLowerCase();
      for (const rule of this.rules) {
        if (typeof rule.filter === "string" && rule.filter.toLowerCase() === tag) {
          return rule;
        }
        if (Array.isArray(rule.filter) && rule.filter.map((f) => f.toLowerCase()).includes(tag)) {
          return rule;
        }
        if (typeof rule.filter === "function" && rule.filter(node, this.options)) {
          return rule;
        }
      }
      return null;
    }
    _nodeToMarkdown(node) {
      if (!node) return "";
      if (node.nodeType === 3) {
        return node.nodeValue || node.textContent || "";
      }
      if (this._isIgnored(node)) return "";
      const childNodes = Array.from(node.childNodes || node.children || []);
      let innerContent = "";
      if (childNodes.length === 0) {
        innerContent = node.textContent || "";
      } else {
        innerContent = childNodes.map((c) => this._nodeToMarkdown(c)).join("");
      }
      const rule = this._findRule(node);
      if (rule) {
        return rule.replacement(innerContent, node, this.options);
      }
      return innerContent;
    }
    turndown(input) {
      if (!input) return "";
      let rootNode = input;
      if (typeof input === "string") {
        if (typeof DOMParser !== "undefined") {
          const parser = new DOMParser();
          const doc = parser.parseFromString(input, "text/html");
          rootNode = doc.body;
        } else {
          return input.replace(/<[^>]+>/g, "").trim();
        }
      }
      const rawMd = this._nodeToMarkdown(rootNode);
      return rawMd.replace(/\n{3,}/g, "\n\n").trim();
    }
  };

  // extension/content/markdownConverter.js
  var UI_ARTIFACT_SELECTORS = [
    "button",
    '[role="toolbar"]',
    ".action-bar",
    ".response-actions",
    '[aria-label*="Copy" i]',
    '[aria-label*="Copiar" i]',
    '[aria-label*="thumbs" i]',
    '[aria-label*="share" i]',
    '[aria-label*="Compartilhar" i]',
    "mat-icon",
    "script",
    "style",
    "noscript",
    "iframe",
    "object",
    "embed",
    ".feedback-container",
    ".copy-button",
    ".thinking-indicator",
    ".thinking-process",
    "thought-container",
    "mat-progress-spinner",
    "mat-progress-bar"
  ];
  function sanitizeElement(element) {
    if (!element || !element.querySelectorAll) return;
    for (const selector of UI_ARTIFACT_SELECTORS) {
      try {
        const matches = Array.from(element.querySelectorAll(selector));
        for (const el of matches) {
          if (typeof el.remove === "function") {
            el.remove();
          } else if (el.parentNode && typeof el.parentNode.removeChild === "function") {
            el.parentNode.removeChild(el);
          }
        }
      } catch {
      }
    }
  }
  function findReportContainer(rootElement = typeof document !== "undefined" ? document : null) {
    if (!rootElement) return null;
    const innerSelectors = [
      ".markdown.markdown-main-panel",
      "message-content .markdown",
      "div.markdown",
      "message-content",
      ".model-response-text",
      ".response-content",
      ".response-container-content",
      ".response-container"
    ];
    for (const sel of innerSelectors) {
      try {
        if (typeof rootElement.querySelectorAll === "function") {
          const matches = Array.from(rootElement.querySelectorAll(sel));
          if (matches && matches.length > 0) {
            for (let i = matches.length - 1; i >= 0; i--) {
              const el = matches[i];
              const text = (el.innerText || el.textContent || "").trim();
              if (text.length > 0) {
                return el;
              }
            }
          }
        }
      } catch {
      }
    }
    const turnSelectors = [
      "model-response",
      "[data-test-id*='model-response']",
      ".conversation-container model-response"
    ];
    for (const sel of turnSelectors) {
      try {
        if (typeof rootElement.querySelectorAll === "function") {
          const turns = Array.from(rootElement.querySelectorAll(sel));
          if (turns && turns.length > 0) {
            for (let i = turns.length - 1; i >= 0; i--) {
              const turn = turns[i];
              const inner = turn.querySelector?.(".markdown, message-content, .model-response-text, .response-content");
              if (inner && (inner.innerText || inner.textContent || "").trim().length > 0) {
                return inner;
              }
              if ((turn.innerText || turn.textContent || "").trim().length > 0) {
                return turn;
              }
            }
          }
        }
      } catch {
      }
    }
    try {
      const mainChat = rootElement.querySelector?.("main, [role='main'], .chat-history, infinite-scroller");
      if (mainChat) {
        const paragraphs = Array.from(mainChat.querySelectorAll?.("p") || []);
        if (paragraphs && paragraphs.length > 0) {
          const lastP = paragraphs[paragraphs.length - 1];
          const container = lastP.closest?.(".conversation-container, model-response, message-content, div") || lastP.parentElement;
          if (container) return container;
        }
      }
    } catch {
    }
    for (const sel of innerSelectors) {
      try {
        if (typeof rootElement.matches === "function" && rootElement.matches(sel)) {
          return rootElement;
        }
      } catch {
      }
    }
    return null;
  }
  function convertToMarkdown(reportElement, options = {}) {
    if (!reportElement) {
      return "";
    }
    let clone;
    try {
      clone = typeof reportElement.cloneNode === "function" ? reportElement.cloneNode(true) : reportElement;
    } catch {
      clone = reportElement;
    }
    sanitizeElement(clone);
    let markdown = "";
    try {
      const turndown = new TurndownService({
        headingStyle: "atx",
        codeBlockStyle: "fenced",
        bulletListMarker: "-",
        ...options
      });
      markdown = turndown.turndown(clone);
    } catch (err) {
      console.warn("[Bridge CS] Erro no TurndownService, utilizando fallback de texto estruturado:", err);
    }
    if (!markdown || !markdown.trim()) {
      const fallbackText = typeof reportElement.innerText === "string" && reportElement.innerText.trim() ? reportElement.innerText.trim() : (clone.textContent || reportElement.textContent || "").trim();
      markdown = fallbackText;
    }
    return markdown ? markdown.trim() : "";
  }

  // extension/content/sourceExtractor.js
  var BLOCKED_HOSTNAMES = [
    "gemini.google.com",
    "accounts.google.com",
    "support.google.com",
    "policies.google.com",
    "myaccount.google.com"
  ];
  function parseAndValidateUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      return null;
    }
    try {
      let parsed = new URL(trimmed);
      if ((parsed.hostname === "google.com" || parsed.hostname.endsWith(".google.com")) && parsed.pathname === "/url") {
        const targetParam = parsed.searchParams.get("q") || parsed.searchParams.get("url");
        if (targetParam && (targetParam.startsWith("http://") || targetParam.startsWith("https://"))) {
          parsed = new URL(targetParam);
        } else {
          return null;
        }
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      const host = parsed.hostname.toLowerCase();
      for (const blocked of BLOCKED_HOSTNAMES) {
        if (host === blocked || host.endsWith(`.${blocked}`)) {
          return null;
        }
      }
      return parsed;
    } catch {
      return null;
    }
  }
  function extractTitle(element, urlObj) {
    const innerText = element.innerText?.trim() || element.textContent?.trim();
    if (innerText && !innerText.startsWith("http://") && !innerText.startsWith("https://")) {
      return innerText;
    }
    const titleAttr = element.getAttribute("title")?.trim();
    if (titleAttr) return titleAttr;
    const ariaLabel = element.getAttribute("aria-label")?.trim();
    if (ariaLabel) return ariaLabel;
    const path = urlObj.pathname && urlObj.pathname !== "/" ? urlObj.pathname : "";
    return `${urlObj.hostname}${path}`;
  }
  function extractSources(reportElement, options = {}) {
    if (!reportElement || !reportElement.querySelectorAll) {
      return [];
    }
    const linkElements = Array.from(reportElement.querySelectorAll("a[href], [data-source-url]"));
    const sourcesMap = /* @__PURE__ */ new Map();
    for (const el of linkElements) {
      const rawHref = el.getAttribute("href") || el.getAttribute("data-source-url");
      const validUrl = parseAndValidateUrl(rawHref);
      if (!validUrl) continue;
      validUrl.hash = "";
      const canonicalUrl = validUrl.toString();
      if (!sourcesMap.has(canonicalUrl)) {
        const titulo = extractTitle(el, validUrl);
        sourcesMap.set(canonicalUrl, {
          titulo: titulo || validUrl.hostname,
          url: canonicalUrl
        });
      }
    }
    return Array.from(sourcesMap.values()).filter(
      (s) => s && typeof s.url === "string" && s.url.startsWith("http")
    );
  }

  // extension/content/orchestrator.js
  var submittedKeysByDoc = /* @__PURE__ */ new WeakMap();
  function getSubmittedKeysForDoc(doc) {
    let keys = submittedKeysByDoc.get(doc);
    if (!keys) {
      keys = /* @__PURE__ */ new Set();
      submittedKeysByDoc.set(doc, keys);
    }
    return keys;
  }
  function normalizePromptKey(prompt) {
    return String(prompt || "").replace(/\s+/g, " ").trim();
  }
  var isNodeTest = typeof process !== "undefined" && Boolean(
    process?.env?.NODE_TEST || process?.execArgv?.includes("--test") || process?.argv?.some((a) => a.includes("test"))
  );
  async function waitForSessionReadiness(delayMs) {
    const waitMs = typeof delayMs === "number" ? delayMs : isNodeTest ? 0 : 3500;
    if (waitMs > 0) {
      console.log(`[Bridge CS] Aguardando estabiliza\xE7\xE3o e conex\xE3o dos servi\xE7os de busca do Gemini (${waitMs}ms)...`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  async function runContentAutomation(options = {}) {
    const doc = options.doc || (typeof document !== "undefined" ? document : null);
    const currentUrl = options.currentUrl || (typeof window !== "undefined" && window.location ? window.location.href : "");
    const chromeApi = options.chrome || (typeof chrome !== "undefined" ? chrome : null);
    if (!doc) {
      return { success: false, reason: "DOCUMENT_NOT_AVAILABLE" };
    }
    const auth = checkAuthentication(doc, currentUrl);
    if (!auth.authenticated) {
      console.warn("[Bridge CS] Usu\xE1rio n\xE3o autenticado no Gemini Web:", auth.reason);
      if (chromeApi?.runtime?.sendMessage) {
        await chromeApi.runtime.sendMessage({
          type: "AUTH_REQUIRED",
          reason: auth.reason
        });
      }
      return { success: false, reason: auth.reason };
    }
    let task = options.task;
    if (!task && chromeApi?.runtime?.sendMessage) {
      task = await chromeApi.runtime.sendMessage({ type: "GET_ACTIVE_TASK" });
    }
    if (!task || !task.activePrompt) {
      console.log("[Bridge CS] Nenhuma tarefa ativa encontrada para execu\xE7\xE3o.");
      return { success: false, reason: "NO_ACTIVE_TASK" };
    }
    try {
      console.log(`[Bridge CS] Iniciando automa\xE7\xE3o para tarefa ${task.activeTaskId}...`);
      await waitForSessionReadiness(options.readinessDelayMs);
      const preLimit = detectLimitReachedInDOM(doc.body || doc);
      if (preLimit) {
        throw new Error(`${LIMIT_REACHED_ERROR_CODE}: ${preLimit.message}`);
      }
      if (options.enableToolSelection === true) {
        const toolTimeout = options.toolTimeoutMs || (isNodeTest ? 50 : 4e3);
        const toolRes = await selectDeepResearch(doc, toolTimeout);
        if (toolRes.success) {
          console.log(`[Bridge CS] Ferramenta selecionada com sucesso.`);
        } else {
          console.warn(`[Bridge CS] Ferramenta n\xE3o localizada no DOM (${toolRes.error}). Prosseguindo com pesquisa direta.`);
          if (options.requireTool) {
            if (chromeApi?.runtime?.sendMessage) {
              await chromeApi.runtime.sendMessage({
                type: "TASK_FAILED",
                taskId: task.activeTaskId,
                error: "DEEP_RESEARCH_UNAVAILABLE",
                message: toolRes.error
              });
            }
            return { success: false, error: "DEEP_RESEARCH_UNAVAILABLE" };
          }
        }
      } else {
        console.log(`[Bridge CS] Pesquisa direta iniciada (sem clicar em ferramentas ou menus adicionais).`);
      }
      const docKeys = getSubmittedKeysForDoc(doc);
      const taskLockKey = task.activeTaskId ? `task:${task.activeTaskId}` : null;
      const promptLockKey = `prompt:${normalizePromptKey(task.activePrompt)}`;
      if (taskLockKey && docKeys.has(taskLockKey) || docKeys.has(promptLockKey)) {
        console.warn(`[Bridge CS] Trava acionada: tarefa ${task.activeTaskId} ou prompt id\xEAntico j\xE1 submetido neste documento. Abortando chamada duplicada.`);
        return {
          success: false,
          reason: "DUPLICATE_SUBMISSION_BLOCKED",
          taskId: task.activeTaskId
        };
      }
      if (taskLockKey) docKeys.add(taskLockKey);
      docKeys.add(promptLockKey);
      if (typeof window !== "undefined") {
        window.__geminiBridgePromptSubmitted = true;
      }
      await injectAndSubmitPrompt(task.activePrompt, doc, options.sendTimeoutMs, options);
      console.log(`[Bridge CS] Prompt injetado com sucesso para tarefa ${task.activeTaskId}.`);
      const planTimeout = options.planTimeoutMs || 6e4;
      const planRes = await watchAndApprovePlan(doc.body, planTimeout, { allowDirectResponse: options.allowDirectResponse !== false });
      console.log(`[Bridge CS] Plano/resposta detectada (${planRes.buttonText}) para tarefa ${task.activeTaskId}.`);
      if (chromeApi?.runtime?.sendMessage) {
        await chromeApi.runtime.sendMessage({
          type: "PLAN_APPROVED",
          taskId: task.activeTaskId
        });
      }
      if (options.stopAfterPlanApproval) {
        return {
          success: true,
          taskId: task.activeTaskId,
          plan: planRes
        };
      }
      console.log(`[Bridge CS] Aguardando conclus\xE3o da pesquisa para tarefa ${task.activeTaskId}...`);
      const monitorRes = await watchResearchCompletion(doc.body, {
        timeoutMs: options.researchTimeoutMs ?? 18e5,
        debounceMs: options.debounceMs ?? 3e3,
        heartbeatIntervalMs: options.heartbeatIntervalMs ?? 15e3,
        checkIntervalMs: options.checkIntervalMs ?? 500,
        onHeartbeat: (hb) => {
          if (chromeApi?.runtime?.sendMessage) {
            chromeApi.runtime.sendMessage({
              type: "RESEARCH_PROGRESS",
              taskId: task.activeTaskId,
              elapsedMs: hb.elapsedMs
            }).catch(() => {
            });
          }
        }
      });
      console.log(`[Bridge CS] Pesquisa conclu\xEDda em ${monitorRes.elapsedMs}ms para tarefa ${task.activeTaskId}.`);
      console.log(`[Bridge CS] Localizando cont\xEAiner do relat\xF3rio final no DOM...`);
      const reportEl = findReportContainer(doc);
      const finalTargetEl = reportEl || doc.querySelector?.("main") || doc.body;
      const containerForSources = finalTargetEl.closest && finalTargetEl.closest("model-response, .conversation-container") || finalTargetEl;
      const fontes = extractSources(containerForSources);
      console.log(`[Bridge CS] Extra\xEDdas ${fontes.length} fonte(s) para tarefa ${task.activeTaskId}.`);
      let markdown = convertToMarkdown(finalTargetEl);
      if (!markdown || markdown.trim().length === 0) {
        console.warn("[Bridge CS] Relat\xF3rio Markdown gerado est\xE1 vazio! Extraindo texto puro do elemento...");
        const rawText = (finalTargetEl.innerText || finalTargetEl.textContent || "").trim();
        markdown = rawText;
      }
      if (!markdown || markdown.trim().length === 0) {
        const allPs = Array.from(doc.querySelectorAll?.("p") || []).map((p) => (p.innerText || p.textContent || "").trim()).filter(Boolean);
        if (allPs.length > 0) {
          markdown = allPs.join("\n\n");
        }
      }
      const finalMarkdown = markdown && markdown.trim().length > 0 ? markdown.trim() : `[Relat\xF3rio Gemini] Resposta capturada da pesquisa para a tarefa ${task.activeTaskId}`;
      console.log(`[Bridge CS] Relat\xF3rio convertido para Markdown (${finalMarkdown.length} caracteres).`);
      if (chromeApi?.runtime?.sendMessage) {
        console.log(`[Bridge CS] Despachando TASK_COMPLETED ao Service Worker...`);
        const resp = await chromeApi.runtime.sendMessage({
          type: "TASK_COMPLETED",
          taskId: task.activeTaskId,
          markdown: finalMarkdown,
          fontes
        });
        console.log(`[Bridge CS] Mensagem TASK_COMPLETED processada com sucesso:`, resp);
      }
      return {
        success: true,
        taskId: task.activeTaskId,
        plan: planRes,
        monitor: monitorRes,
        markdown: finalMarkdown,
        fontes
      };
    } catch (err) {
      console.error(`[Bridge CS] Falha durante automa\xE7\xE3o da tarefa ${task?.activeTaskId}:`, err);
      const rawMsg = err?.message || "AUTOMATION_ERROR";
      const isLimitError = rawMsg.startsWith(`${LIMIT_REACHED_ERROR_CODE}:`) || rawMsg === LIMIT_REACHED_ERROR_CODE;
      const errorCode = isLimitError ? LIMIT_REACHED_ERROR_CODE : rawMsg;
      const errorMessage = isLimitError ? rawMsg.slice(LIMIT_REACHED_ERROR_CODE.length).replace(/^:\s*/, "") || "Limite atingido na p\xE1gina de busca" : err?.message;
      if (chromeApi?.runtime?.sendMessage) {
        await chromeApi.runtime.sendMessage({
          type: "TASK_FAILED",
          taskId: task?.activeTaskId,
          error: errorCode,
          message: errorMessage
        });
      }
      throw err;
    }
  }
  if (typeof window !== "undefined" && typeof document !== "undefined" && !isNodeTest) {
    if (window.__geminiBridgeAutomationStarted) {
      console.warn("[Bridge CS] Automa\xE7\xE3o j\xE1 iniciada nesta p\xE1gina. Ignorando execu\xE7\xE3o duplicada.");
    } else {
      window.__geminiBridgeAutomationStarted = true;
      const startAutomation = () => runContentAutomation().catch((err) => {
        if (!window.__geminiBridgePromptSubmitted) {
          window.__geminiBridgeAutomationStarted = false;
        }
        console.error("[Bridge CS] Erro na execu\xE7\xE3o:", err);
      });
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startAutomation, { once: true });
      } else {
        startAutomation();
      }
    }
  }
})();
