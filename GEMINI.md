<!-- GSD:project-start source:PROJECT.md -->
## Project

**Gemini Web Deep Research Bridge**

Uma ponte desacoplada e 100% autônoma entre uma aplicação backend local e a interface web do Google Gemini (`gemini.google.com`), permitindo disparar pesquisas aprofundadas (*Deep Research*), aprovar automaticamente planos de pesquisa intermediários gerados pela UI, extrair o relatório final em Markdown com metadados e fontes citadas, e entregá-lo via API REST para processamento local sem qualquer intervenção humana.

**Core Value:** Executar pesquisas autônomas no Gemini Deep Research usando uma sessão autenticada real de usuário via Extensão Chrome (Manifest V3) sem disparar bloqueios anti-bot ou requerer automação externa de navegador/GUI.

### Constraints

- **Arquitetura**: Extensão Chrome Manifest V3 + Servidor Local FastAPI (`localhost:5000`).
- **Autonomia**: 100% autônomo / zero intervenção humana durante o ciclo de pesquisa.
- **Formato de Saída**: Markdown limpo acompanhado de metadados estruturados (título, fontes, timestamp, task_id).
- **Tempo de Execução**: Suporte a pesquisas de longa duração com monitoramento resiliente de estado na aba.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Chrome Extension Manifest V3 | V3 (Chrome 120+) | Plataforma da Extensão | Padrão obrigatório do ecossistema Chrome, seguro e opera no contexto de cookies/sessão real do usuário sem disparar proteções anti-bot |
| Python / FastAPI | 0.115+ | Backend Local REST | Alto desempenho assíncrono, documentação OpenAPI automática e tipagem estrita com Pydantic |
| Uvicorn | 0.32+ | Servidor ASGI | Servidor web assíncrono leve e confiável para servir a API local em `localhost:5000` |
| SQLite3 (Python built-in / aiosqlite) | 3.x | Persistência local | Armazenamento serverless de tarefas e relatórios com zero configuração de infraestrutura |
| Vanilla JavaScript (ES2022+) | Modern ES | Content Script & Service Worker | Evita sobrecarga de bundling pesado, facilita depuração e inspeção direta no DevTools |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Turndown | 7.2+ | Conversor HTML para Markdown | Utilizado no `content.js` para converter o DOM renderizado do relatório em Markdown limpo |
| Pydantic | 2.9+ | Validação de Schemas | Modelagem das requisições de tarefas, metadados e relatórios no FastAPI |
| pytest + pytest-asyncio | 8.3+ | Testes Automatizados | Testes unitários e de integração para os endpoints da API FastAPI |
### Development Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| Chrome Extensions Developer Mode | Carregar extensão descompactada (`Load Unpacked`) | Permite reload rápido e inspeção do Service Worker e das abas |
| Curl / HTTPie / FastAPI Swagger UI | Testar os endpoints locais (`/docs`) | Facilita simular inserção de tarefas e consulta de status |
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Extensão Chrome MV3 | Playwright / Puppeteer | Apenas se o site não possuir proteções anti-bot e Cloudflare/Google reCAPTCHA; Playwright é bloqueado no login do Google |
| FastAPI | Node.js Express | Se o projeto tivesse stack 100% JS, mas Python é preferido pelo usuário e ideal para pipelines de IA/NLP |
| SQLite | PostgreSQL / Redis | Necessário apenas para clusters distribuídos; para fila local `localhost`, SQLite é ideal e sem dependências |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Manifest V2 | Obsoleto e descontinuado pela Google Web Store / Chromium | Manifest V3 |
| PyAutoGUI / SendKeys | Frágil a resolução de tela, foco de janela e impede uso do PC | Extensão Chrome injetando eventos DOM |
| `setInterval` infinito no Service Worker | Service Worker do MV3 é suspenso após 30s de inatividade | `chrome.alarms` e eventos de mensagem acionados pelo `content.js` |
## Sources
- Google Chrome Extensions MV3 Official Documentation
- FastAPI Official Guides & Pydantic v2 Specifications
- Gemini Web DOM patterns & observation
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
