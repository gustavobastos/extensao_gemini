/**
 * Mock leve de DOM para execução de testes em ambiente Node.js.
 * Simula Window, Document, MockElement, MockMutationObserver e eventos sintéticos.
 */

class MockClassList {
  constructor(element) {
    this.element = element;
    this._classes = new Set();
  }

  add(...classNames) {
    for (const cls of classNames) {
      if (cls) this._classes.add(cls);
    }
  }

  remove(...classNames) {
    for (const cls of classNames) {
      this._classes.delete(cls);
    }
  }

  contains(cls) {
    return this._classes.has(cls);
  }

  toggle(cls, force) {
    if (typeof force === "boolean") {
      if (force) this.add(cls);
      else this.remove(cls);
      return force;
    }
    if (this._classes.has(cls)) {
      this._classes.delete(cls);
      return false;
    }
    this._classes.add(cls);
    return true;
  }

  get value() {
    return Array.from(this._classes).join(" ");
  }

  set value(val) {
    this._classes.clear();
    if (val) {
      val.split(/\s+/).forEach((c) => c && this._classes.add(c));
    }
  }
}

export class MockElement {
  constructor(tagName) {
    this.tagName = (tagName || "DIV").toUpperCase();
    this.nodeName = this.tagName;
    this.nodeType = 1; // Node.ELEMENT_NODE
    this.attributes = new Map();
    this.classList = new MockClassList(this);
    this.children = [];
    this.parentNode = null;
    this._textContent = "";
    this._listeners = new Map();
    this.isFocused = false;
  }

  get childNodes() {
    return this.children;
  }

  cloneNode(deep = false) {
    const clone = new MockElement(this.tagName);
    for (const [k, v] of this.attributes.entries()) {
      clone.attributes.set(k, v);
    }
    clone.classList.value = this.classList.value;
    clone._textContent = this._textContent;
    if (deep) {
      for (const child of this.children) {
        clone.appendChild(child.cloneNode(true));
      }
    }
    return clone;
  }

  remove() {
    if (this.parentNode) {
      this.parentNode.removeChild(this);
    }
  }

  get textContent() {
    if (this.children.length === 0) {
      return this._textContent;
    }
    return this._textContent + this.children.map((c) => c.textContent).join("");
  }

  set textContent(val) {
    this._textContent = val === null || val === undefined ? "" : String(val);
    this.children = [];
  }

  get innerText() {
    return this.textContent;
  }

  set innerText(val) {
    this.textContent = val;
  }

  get disabled() {
    return this.hasAttribute("disabled");
  }

  set disabled(val) {
    if (val) {
      this.setAttribute("disabled", "");
    } else {
      this.removeAttribute("disabled");
    }
  }

  getAttribute(name) {
    const lower = name.toLowerCase();
    if (lower === "class") {
      return this.classList.value || null;
    }
    return this.attributes.has(lower) ? this.attributes.get(lower) : null;
  }

  setAttribute(name, val) {
    const lower = name.toLowerCase();
    const strVal = String(val);
    if (lower === "class") {
      this.classList.value = strVal;
    } else {
      this.attributes.set(lower, strVal);
    }
  }

  removeAttribute(name) {
    const lower = name.toLowerCase();
    if (lower === "class") {
      this.classList.value = "";
    } else {
      this.attributes.delete(lower);
    }
  }

  hasAttribute(name) {
    const lower = name.toLowerCase();
    if (lower === "class") {
      return this.classList._classes.size > 0;
    }
    return this.attributes.has(lower);
  }

  appendChild(child) {
    if (child.parentNode) {
      child.parentNode.removeChild(child);
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index !== -1) {
      this.children.splice(index, 1);
      child.parentNode = null;
    }
    return child;
  }

  contains(element) {
    if (!element) return false;
    if (element === this) return true;
    for (const child of this.children) {
      if (child.contains(element)) return true;
    }
    return false;
  }

  addEventListener(event, listener) {
    const ev = event.toLowerCase();
    if (!this._listeners.has(ev)) {
      this._listeners.set(ev, []);
    }
    this._listeners.get(ev).push(listener);
  }

  removeEventListener(event, listener) {
    const ev = event.toLowerCase();
    if (this._listeners.has(ev)) {
      this._listeners.set(
        ev,
        this._listeners.get(ev).filter((l) => l !== listener)
      );
    }
  }

  dispatchEvent(event) {
    event.target = this;
    event.currentTarget = this;
    let node = this;

    // Dispatch to listeners on target
    const listeners = this._listeners.get(event.type.toLowerCase()) || [];
    for (const listener of listeners) {
      listener.call(this, event);
    }

    // Bubbling
    if (event.bubbles) {
      let parent = node.parentNode;
      while (parent) {
        event.currentTarget = parent;
        const parentListeners = parent._listeners ? parent._listeners.get(event.type.toLowerCase()) || [] : [];
        for (const listener of parentListeners) {
          listener.call(parent, event);
        }
        parent = parent.parentNode;
      }
    }

    return !event.defaultPrevented;
  }

  focus() {
    this.isFocused = true;
    const ev = new MockEvent("focus", { bubbles: false });
    this.dispatchEvent(ev);
  }

  click() {
    const ev = new MockMouseEvent("click", { bubbles: true, cancelable: true });
    return this.dispatchEvent(ev);
  }

  matches(selector) {
    return matchesSelector(this, selector);
  }

  querySelector(selector) {
    const results = this.querySelectorAll(selector);
    return results.length > 0 ? results[0] : null;
  }

  querySelectorAll(selector) {
    if (selector.includes(",")) {
      const parts = splitByComma(selector);
      const results = [];
      for (const part of parts) {
        for (const el of this.querySelectorAll(part)) {
          if (!results.includes(el)) results.push(el);
        }
      }
      return results;
    }

    const matched = [];
    const parts = splitCompoundSelector(selector);

    if (parts.length > 1) {
      // Descendant selector, e.g. "rich-textarea div[contenteditable="true"]"
      const findDescendants = (root, index) => {
        const currentPart = parts[index];
        const isLast = index === parts.length - 1;

        const collect = (node) => {
          for (const child of node.children) {
            if (matchesSelector(child, currentPart)) {
              if (isLast) {
                if (!matched.includes(child)) matched.push(child);
              } else {
                findDescendants(child, index + 1);
              }
            }
            collect(child);
          }
        };
        collect(root);
      };
      findDescendants(this, 0);
      return matched;
    }

    // Single segment selector
    const walk = (node) => {
      for (const child of node.children) {
        if (matchesSelector(child, selector)) {
          matched.push(child);
        }
        walk(child);
      }
    };
    walk(this);
    return matched;
  }
}

/**
 * Divide seletores separados por vírgula respeitando colchetes e aspas.
 */
function splitByComma(selector) {
  const parts = [];
  let current = "";
  let insideBracket = false;
  let insideQuote = null;

  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if ((ch === '"' || ch === "'") && !insideQuote) {
      insideQuote = ch;
      current += ch;
    } else if (ch === insideQuote) {
      insideQuote = null;
      current += ch;
    } else if (ch === "[" && !insideQuote) {
      insideBracket = true;
      current += ch;
    } else if (ch === "]" && !insideQuote) {
      insideBracket = false;
      current += ch;
    } else if (ch === "," && !insideBracket && !insideQuote) {
      if (current.trim()) {
        parts.push(current.trim());
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.trim()) {
    parts.push(current.trim());
  }
  return parts;
}

/**
 * Divide seletores compostos por espaços respeitando colchetes e aspas.
 */
function splitCompoundSelector(selector) {
  const parts = [];
  let current = "";
  let insideBracket = false;
  let insideQuote = null;

  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if ((ch === '"' || ch === "'") && !insideQuote) {
      insideQuote = ch;
      current += ch;
    } else if (ch === insideQuote) {
      insideQuote = null;
      current += ch;
    } else if (ch === "[" && !insideQuote) {
      insideBracket = true;
      current += ch;
    } else if (ch === "]" && !insideQuote) {
      insideBracket = false;
      current += ch;
    } else if (/\s/.test(ch) && !insideBracket && !insideQuote) {
      if (current.trim()) {
        parts.push(current.trim());
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.trim()) {
    parts.push(current.trim());
  }
  return parts;
}

/**
 * Helper para checar se um elemento casa com um seletor simples.
 */
function matchesSelector(element, selector) {
  // Trata seletores separados por vírgula
  if (selector.includes(",")) {
    const subs = splitByComma(selector);
    return subs.some((sub) => matchesSelector(element, sub));
  }

  let sel = selector.trim();

  // Pseudo-classe :not(...)
  const notMatch = sel.match(/:not\(([^)]+)\)/);
  if (notMatch) {
    const inner = notMatch[1];
    if (matchesSelector(element, inner)) {
      return false;
    }
    sel = sel.replace(notMatch[0], "");
  }

  if (!sel) return true;

  // Extrai atributos [attr], [attr="val"], [attr*="val"], [attr*="val" i]
  const attrRegex = /\[([a-zA-Z0-9\-_]+)(?:([*~|^$]?=)(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?(\s+i)?\]/g;
  let attrMatch;
  while ((attrMatch = attrRegex.exec(sel)) !== null) {
    const attrName = attrMatch[1];
    const operator = attrMatch[2];
    const attrVal = attrMatch[3] ?? attrMatch[4] ?? attrMatch[5];
    const caseInsensitive = Boolean(attrMatch[6]);

    if (!element.hasAttribute(attrName)) {
      return false;
    }

    if (operator) {
      let actual = element.getAttribute(attrName) || "";
      let expected = attrVal !== undefined ? attrVal : "";
      if (caseInsensitive) {
        actual = actual.toLowerCase();
        expected = expected.toLowerCase();
      }

      if (operator === "=" && actual !== expected) {
        return false;
      }
      if (operator === "*=" && !actual.includes(expected)) {
        return false;
      }
    }
  }

  sel = sel.replace(attrRegex, "");

  // Extrai nome da tag se presente no início
  const tagMatch = sel.match(/^([a-zA-Z0-9\-_]+)/);
  if (tagMatch) {
    const requiredTag = tagMatch[1].toUpperCase();
    if (element.tagName !== requiredTag) {
      return false;
    }
    sel = sel.slice(tagMatch[1].length);
  }

  // Extrai classes (.className)
  const classMatches = sel.matchAll(/\.([a-zA-Z0-9\-_]+)/g);
  for (const match of classMatches) {
    if (!element.classList.contains(match[1])) {
      return false;
    }
  }

  return true;
}

export class MockDocument {
  constructor() {
    this.body = new MockElement("BODY");
    this.head = new MockElement("HEAD");
    this.documentElement = new MockElement("HTML");
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.location = { href: "https://gemini.google.com/app" };
    this.executedCommands = [];
    this._listeners = new Map();
  }

  createElement(tagName) {
    return new MockElement(tagName);
  }

  querySelector(selector) {
    if (matchesSelector(this.body, selector)) return this.body;
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector) {
    const results = [];
    if (matchesSelector(this.body, selector)) results.push(this.body);
    return results.concat(this.body.querySelectorAll(selector));
  }

  execCommand(command, showUI, value) {
    this.executedCommands.push({ command, showUI, value });
    return true;
  }

  addEventListener(event, listener) {
    const ev = event.toLowerCase();
    if (!this._listeners.has(ev)) this._listeners.set(ev, []);
    this._listeners.get(ev).push(listener);
  }

  removeEventListener(event, listener) {
    const ev = event.toLowerCase();
    if (this._listeners.has(ev)) {
      this._listeners.set(ev, this._listeners.get(ev).filter((l) => l !== listener));
    }
  }

  dispatchEvent(event) {
    const listeners = this._listeners.get(event.type.toLowerCase()) || [];
    for (const listener of listeners) {
      listener.call(this, event);
    }
    return true;
  }
}

export class MockMutationObserver {
  static instances = [];

  constructor(callback) {
    this.callback = callback;
    this.target = null;
    this.options = null;
    this.connected = true;
    MockMutationObserver.instances.push(this);
  }

  observe(target, options) {
    this.target = target;
    this.options = options;
    this.connected = true;
  }

  disconnect() {
    this.connected = false;
  }

  takeRecords() {
    return [];
  }

  trigger(mutations = []) {
    if (this.connected && typeof this.callback === "function") {
      this.callback(mutations, this);
    }
  }

  static triggerAll(mutations = []) {
    for (const instance of MockMutationObserver.instances) {
      if (instance.connected) {
        instance.trigger(mutations);
      }
    }
  }

  static reset() {
    MockMutationObserver.instances = [];
  }
}

export class MockEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = Boolean(init.bubbles);
    this.cancelable = Boolean(init.cancelable);
    this.defaultPrevented = false;
    this.target = null;
    this.currentTarget = null;
  }

  preventDefault() {
    if (this.cancelable) {
      this.defaultPrevented = true;
    }
  }
}

export class MockMouseEvent extends MockEvent {}

export class MockInputEvent extends MockEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.inputType = init.inputType || "";
    this.data = init.data || "";
  }
}

export class MockKeyboardEvent extends MockEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.key = init.key || "";
    this.code = init.code || "";
    this.keyCode = init.keyCode || 0;
  }
}

export class MockCustomEvent extends MockEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.detail = init.detail || null;
  }
}

/**
 * Configura ambiente global simulado com window, document e construtores de eventos.
 */
export function setupDOMEnvironment(initialUrl = "https://gemini.google.com/app") {
  const doc = new MockDocument();
  doc.location.href = initialUrl;

  const win = {
    document: doc,
    location: doc.location,
    addEventListener: doc.addEventListener.bind(doc),
    removeEventListener: doc.removeEventListener.bind(doc),
    dispatchEvent: doc.dispatchEvent.bind(doc)
  };

  globalThis.document = doc;
  globalThis.window = win;
  globalThis.Event = MockEvent;
  globalThis.MouseEvent = MockMouseEvent;
  globalThis.InputEvent = MockInputEvent;
  globalThis.KeyboardEvent = MockKeyboardEvent;
  globalThis.CustomEvent = MockCustomEvent;
  globalThis.MutationObserver = MockMutationObserver;

  MockMutationObserver.reset();

  return { document: doc, window: win };
}
