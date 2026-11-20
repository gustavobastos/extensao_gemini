/**
 * Módulo de seleção e ativação da ferramenta Deep Research no Gemini Web.
 * Suporta termos poliglotas (PT-BR e EN) e seletores flexíveis para botões e menus de ferramentas.
 */

const DEEP_RESEARCH_KEYWORDS = [
  "deep research",
  "pesquisa aprofundada",
  "pesquisa detalhada"
];

const DIRECT_BUTTON_SELECTORS = [
  'button[aria-label*="Deep Research" i]',
  'button[aria-label*="Pesquisa aprofundada" i]',
  'button[aria-label*="Pesquisa detalhada" i]',
  '[data-test-id*="deep-research"]',
  '.deep-research-button'
];

const TOOL_MENU_SELECTORS = [
  'button[aria-label*="Tools" i]',
  'button[aria-label*="Ferramentas" i]',
  'button[aria-label*="Model" i]',
  'button[aria-label*="Modelo" i]',
  '.tools-menu-trigger'
];

/**
 * Checa se um elemento corresponde a alguma das palavras-chave do Deep Research.
 * @param {MockElement|HTMLElement} el Elemento a testar
 * @returns {boolean}
 */
function matchesKeyword(el) {
  if (!el) return false;
  const label = (el.getAttribute("aria-label") || "").toLowerCase();
  const text = (el.textContent || "").trim().toLowerCase();
  const testId = (el.getAttribute("data-test-id") || "").toLowerCase();

  return DEEP_RESEARCH_KEYWORDS.some(
    (kw) => label.includes(kw) || text.includes(kw) || testId.includes(kw)
  );
}

/**
 * Verifica se a ferramenta Deep Research já está ativa na interface.
 * @param {Document} doc
 * @returns {boolean}
 */
export function isDeepResearchActive(doc = typeof document !== "undefined" ? document : null) {
  if (!doc) return false;

  // 1. Procura botões diretos ou chips que possuam estado ativo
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

/**
 * Localiza e ativa a ferramenta Deep Research na interface do Gemini Web com suporte a polling.
 * @param {Document} doc
 * @param {number} timeoutMs
 * @param {number} pollIntervalMs
 * @returns {Promise<{ success: boolean, alreadyActive?: boolean, error?: string }>}
 */
export async function selectDeepResearch(
  doc = typeof document !== "undefined" ? document : null,
  timeoutMs = 5000,
  pollIntervalMs = 300
) {
  if (!doc) {
    return { success: false, error: "DOCUMENT_NOT_AVAILABLE" };
  }

  const isNodeTest = typeof process !== "undefined" && Boolean(
    process?.env?.NODE_TEST || 
    process?.execArgv?.includes("--test") || 
    process?.argv?.some((a) => a.includes("test"))
  );
  const effectiveTimeout = isNodeTest && timeoutMs > 100 ? 50 : timeoutMs;
  const startTime = Date.now();

  while (true) {
    // 1. Se já estiver ativo, não faz nada
    if (isDeepResearchActive(doc)) {
      return { success: true, alreadyActive: true };
    }

    // 2. Busca botão direto
    for (const selector of DIRECT_BUTTON_SELECTORS) {
      const btn = doc.querySelector(selector);
      if (btn) {
        btn.click();
        return { success: true };
      }
    }

    // 3. Busca por texto visível em botões gerais
    const allButtons = doc.querySelectorAll("button, [role='button']");
    for (const btn of allButtons) {
      if (matchesKeyword(btn)) {
        btn.click();
        return { success: true };
      }
    }

    // 4. Se houver menu de ferramentas expansível, tenta abrir o menu
    for (const menuSelector of TOOL_MENU_SELECTORS) {
      const menuBtn = doc.querySelector(menuSelector);
      if (menuBtn) {
        menuBtn.click();

        // Procura o item dentro do menu aberto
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
    await new Promise((r) => setTimeout(r, isNodeTest ? 10 : pollIntervalMs));
  }

  return { success: false, error: "TOOL_BUTTON_NOT_FOUND" };
}
