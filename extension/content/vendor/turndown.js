/**
 * TurndownService - Conversor de HTML para Markdown compatível com ES Modules.
 * Implementação standalone vendorizada para o ambiente MV3 Content Script e Node.js.
 * Totalmente compatível com Browser DOM (HTMLCollection, NodeList, TextNodes).
 */

export class TurndownService {
  constructor(options = {}) {
    this.options = {
      headingStyle: "atx",      // "atx" (#) ou "setext" (=/--)
      bulletListMarker: "-",    // "-", "*", "+"
      codeBlockStyle: "fenced", // "fenced" (```) ou "indented" (4 espaços)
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
    // Parágrafos
    this.addRule("paragraph", {
      filter: ["p"],
      replacement: (content) => `\n\n${content.trim()}\n\n`
    });

    // Cabeçalhos H1..H6
    this.addRule("heading", {
      filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
      replacement: (content, node) => {
        const level = parseInt((node.tagName || "").charAt(1), 10) || 1;
        const text = content.trim();
        if (!text) return "";
        if (this.options.headingStyle === "setext") {
          if (level === 1) return `\n\n${text}\n${"=".repeat(text.length)}\n\n`;
          if (level === 2) return `\n\n${text}\n${"-".repeat(text.length)}\n\n`;
        }
        return `\n\n${"#".repeat(level)} ${text}\n\n`;
      }
    });

    // Ênfase (itálico)
    this.addRule("emphasis", {
      filter: ["em", "i"],
      replacement: (content) => {
        const trimmed = content.trim();
        if (!trimmed) return "";
        return `${this.options.emDelimiter}${trimmed}${this.options.emDelimiter}`;
      }
    });

    // Forte (negrito)
    this.addRule("strong", {
      filter: ["strong", "b"],
      replacement: (content) => {
        const trimmed = content.trim();
        if (!trimmed) return "";
        return `${this.options.strongDelimiter}${trimmed}${this.options.strongDelimiter}`;
      }
    });

    // Código em linha e blocos de código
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
          const className = (codeChild.getAttribute && codeChild.getAttribute("class")) || "";
          const match = className.match(/language-([a-zA-Z0-9_-]+)/);
          if (match) lang = match[1];
          codeText = codeChild.textContent || "";
        } else {
          codeText = node.textContent || content;
        }

        codeText = codeText.replace(/^\n+|\n+$/g, "");

        if (this.options.codeBlockStyle === "fenced") {
          const fence = this.options.fence || "```";
          return `\n\n${fence}${lang}\n${codeText}\n${fence}\n\n`;
        }
        return `\n\n    ${codeText.replace(/\n/g, "\n    ")}\n\n`;
      }
    });

    // Blockquote
    this.addRule("blockquote", {
      filter: ["blockquote"],
      replacement: (content) => {
        const trimmed = content.trim();
        if (!trimmed) return "";
        const lines = trimmed.split("\n").map((line) => `> ${line}`).join("\n");
        return `\n\n${lines}\n\n`;
      }
    });

    // Quebra de linha
    this.addRule("lineBreak", {
      filter: ["br"],
      replacement: () => "  \n"
    });

    // Régua horizontal
    this.addRule("horizontalRule", {
      filter: ["hr"],
      replacement: () => "\n\n---\n\n"
    });

    // Links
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

    // Imagens
    this.addRule("image", {
      filter: ["img"],
      replacement: (content, node) => {
        const alt = (node.getAttribute && node.getAttribute("alt")) || "";
        const src = (node.getAttribute && node.getAttribute("src")) || "";
        const title = node.getAttribute && node.getAttribute("title");
        if (!src) return "";
        if (title) {
          return `![${alt}](${src} "${title}")`;
        }
        return `![${alt}](${src})`;
      }
    });

    // Listas e Itens de Lista
    this.addRule("list", {
      filter: ["ul", "ol"],
      replacement: (content) => `\n\n${content.trim()}\n\n`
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
        const result = lines
          .map((line, idx) => (idx === 0 ? prefix + line : indent + line))
          .join("\n");

        return `${result}\n`;
      }
    });

    // Tabelas HTML
    this.addRule("table", {
      filter: ["table"],
      replacement: (content, node) => {
        return `\n\n${this._renderTable(node)}\n\n`;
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

    // Header row
    const firstRow = rows[0];
    const headerCells = [];
    for (let i = 0; i < colCount; i++) {
      headerCells.push(firstRow.cells[i] || "");
    }
    lines.push(`| ${headerCells.join(" | ")} |`);

    // Separator
    const separators = [];
    for (let i = 0; i < colCount; i++) {
      separators.push("---");
    }
    lines.push(`| ${separators.join(" | ")} |`);

    // Data rows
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

    // 1. Nó de texto puro (nodeType === 3)
    if (node.nodeType === 3) {
      return node.nodeValue || node.textContent || "";
    }

    // 2. Elementos ignorados
    if (this._isIgnored(node)) return "";

    // 3. Obtenção segura de nós filhos (Array.from suporta NodeList, HTMLCollection e Array)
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
    // Se o input for string HTML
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
    return rawMd
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
}

export default TurndownService;
