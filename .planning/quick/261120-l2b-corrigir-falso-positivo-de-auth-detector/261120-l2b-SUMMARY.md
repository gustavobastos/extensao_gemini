---
quick_id: "261120-l2b"
slug: "corrigir-falso-positivo-de-auth-detector"
description: "Corrigir falso positivo de detecção de autenticação no Gemini Web"
created: "2026-11-20T18:11:00.000Z"
completed: "2026-11-20T18:12:00.000Z"
status: complete
---

# Quick Task Summary: Corrigir Falso Positivo de Autenticação no Gemini Web

## O que foi feito
1. **Refinamento dos seletores de login (`LOGIN_SELECTORS`)**:
   - Substituição do seletor genérico `a[href*="accounts.google.com"]` (que casava com opções de logout e alternância de perfil no menu do avatar) por caminhos explícitos de login: `accounts.google.com/ServiceLogin`, `accounts.google.com/InteractiveLogin`, `accounts.google.com/signin` e variações em português/inglês de botões/links (*"Sign in"*, *"Fazer login"*, *"Entrar"*).
2. **Priorização da área de prompt ativa**:
   - Se a área de chat/prompt (`rich-textarea` ou `div[contenteditable="true"]`) ou indicador de conta estiver presente no DOM, o estado de autenticado é confirmado imediatamente, eliminando falsos positivos originados por links internos de contas Google no cabeçalho.
3. **Testes Unitários**:
   - Adicionado teste específico em `extension/tests/auth_detector.test.js` cobrindo a coexistência de links `accounts.google.com/SignOutOptions` com o prompt ativo do Gemini.
4. **Build do Content Script**:
   - Reempacotado o arquivo `extension/content/content.js` via `esbuild`.
   - 78 testes Node.js da extensão e 20 testes Pytest do backend executados com 100% de sucesso.
