/**
 * Extrator e sanitizador de fontes e citações referenciadas nos relatórios do Gemini Deep Research.
 * Extrai links externos HTTP(S), descarta links de controle do Gemini/Google,
 * deduplica referências e formata no schema [{ titulo, url }].
 */

const BLOCKED_HOSTNAMES = [
  "gemini.google.com",
  "accounts.google.com",
  "support.google.com",
  "policies.google.com",
  "myaccount.google.com"
];

/**
 * Normaliza e valida se uma URL é externa e segura (HTTP/HTTPS).
 * @param {string} rawUrl URL bruta
 * @returns {URL|null} Objeto URL normalizado ou null se inválido/bloqueado
 */
function parseAndValidateUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;

  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return null;
  }

  try {
    let parsed = new URL(trimmed);

    // Se for URL de redirecionamento do Google (ex: https://www.google.com/url?q=https://...)
    if (
      (parsed.hostname === "google.com" || parsed.hostname.endsWith(".google.com")) &&
      parsed.pathname === "/url"
    ) {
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

/**
 * Extrai o título legível de um link de fonte.
 * @param {object} element Elemento DOM âncora
 * @param {URL} urlObj Objeto URL parseado
 * @returns {string} Título descritivo da fonte
 */
function extractTitle(element, urlObj) {
  const innerText = element.innerText?.trim() || element.textContent?.trim();
  if (innerText && !innerText.startsWith("http://") && !innerText.startsWith("https://")) {
    return innerText;
  }

  const titleAttr = element.getAttribute("title")?.trim();
  if (titleAttr) return titleAttr;

  const ariaLabel = element.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  // Fallback: hostname + pathname limpo
  const path = urlObj.pathname && urlObj.pathname !== "/" ? urlObj.pathname : "";
  return `${urlObj.hostname}${path}`;
}

/**
 * Extrai todas as fontes citadas dentro do contêiner de relatório.
 * @param {object} reportElement Elemento DOM do relatório
 * @param {object} [options] Opções adicionais
 * @returns {Array<{ titulo: string, url: string }>} Lista de fontes deduplicadas
 */
export function extractSources(reportElement, options = {}) {
  if (!reportElement || !reportElement.querySelectorAll) {
    return [];
  }

  const linkElements = Array.from(reportElement.querySelectorAll("a[href], [data-source-url]"));
  const sourcesMap = new Map();

  for (const el of linkElements) {
    const rawHref = el.getAttribute("href") || el.getAttribute("data-source-url");
    const validUrl = parseAndValidateUrl(rawHref);
    if (!validUrl) continue;

    // Remove hash para canonicidade na deduplicação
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

  // Garante que todas as fontes emitidas tenham url válida em string para atender o schema Pydantic
  return Array.from(sourcesMap.values()).filter(
    (s) => s && typeof s.url === "string" && s.url.startsWith("http")
  );
}
