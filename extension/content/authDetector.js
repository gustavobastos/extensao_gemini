/**
 * Módulo de detecção de autenticação e sessão no Gemini Web.
 * Inspeciona URLs e elementos do DOM para determinar se a sessão do usuário está ativa ou se requer login.
 */

const LOGIN_SELECTORS = [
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

  // 2. Se indicadores claros de usuário autenticado (como rich-textarea ou avatar) estão presentes,
  // confirma autenticação para evitar falsos positivos provocados por links internos de conta Google.
  for (const selector of AUTHENTICATED_INDICATORS) {
    const el = doc.querySelector(selector);
    if (el) {
      return {
        authenticated: true
      };
    }
  }

  // 3. Verifica presença de botões explícitos de login
  for (const selector of LOGIN_SELECTORS) {
    const el = doc.querySelector(selector);
    if (el) {
      return {
        authenticated: false,
        reason: "LOGIN_BUTTON_DETECTED"
      };
    }
  }

  // Fallback para botões ou links com texto explícito de login
  if (typeof doc.querySelectorAll === "function") {
    const clickableElements = doc.querySelectorAll('a, button');
    for (const el of clickableElements) {
      const text = (el.textContent || '').trim().toLowerCase();
      if (text === 'fazer login' || text === 'sign in' || text === 'entrar') {
        return {
          authenticated: false,
          reason: "LOGIN_BUTTON_DETECTED"
        };
      }
    }
  }

  // 4. Se nenhum indicador for encontrado (ex: página em carregamento)
  return {
    authenticated: false,
    reason: "PROMPT_AREA_NOT_FOUND"
  };
}
