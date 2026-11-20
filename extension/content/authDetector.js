/**
 * Módulo de detecção de autenticação e sessão no Gemini Web.
 * Inspeciona URLs e elementos do DOM para determinar se a sessão do usuário está ativa ou se requer login.
 */

const LOGIN_SELECTORS = [
  'a[href*="accounts.google.com"]',
  'button[aria-label*="Sign in" i]',
  'button[aria-label*="Fazer login" i]'
];

const AUTHENTICATED_INDICATORS = [
  'rich-textarea',
  'div[contenteditable="true"]',
  'textarea',
  'button[aria-label*="Google Account" i]',
  'button[aria-label*="Conta do Google" i]',
  'img[alt*="Profile" i]',
  'img[alt*="Perfil" i]'
];

/**
 * Verifica o estado de autenticação no DOM atual.
 * @param {Document} doc Objeto Document a ser inspecionado (padrão globalThis.document)
 * @param {string} currentUrl URL atual da janela (padrão globalThis.window?.location?.href)
 * @returns {{ authenticated: boolean, reason?: string }}
 */
export function checkAuthentication(
  doc = typeof document !== "undefined" ? document : null,
  currentUrl = typeof window !== "undefined" && window.location ? window.location.href : ""
) {
  if (!doc) {
    return { authenticated: false, reason: "DOCUMENT_NOT_AVAILABLE" };
  }

  // 1. Verifica se houve redirecionamento para o serviço de contas Google
  if (currentUrl && currentUrl.includes("accounts.google.com")) {
    return {
      authenticated: false,
      reason: "REDIRECTED_TO_LOGIN"
    };
  }

  // 2. Verifica presença de botões explícitos de login
  for (const selector of LOGIN_SELECTORS) {
    const el = doc.querySelector(selector);
    if (el) {
      return {
        authenticated: false,
        reason: "LOGIN_BUTTON_DETECTED"
      };
    }
  }

  // 3. Verifica presença de indicadores de usuário autenticado
  for (const selector of AUTHENTICATED_INDICATORS) {
    const el = doc.querySelector(selector);
    if (el) {
      return {
        authenticated: true
      };
    }
  }

  // 4. Se nenhum indicador for encontrado
  return {
    authenticated: false,
    reason: "PROMPT_AREA_NOT_FOUND"
  };
}
