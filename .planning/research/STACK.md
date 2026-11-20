# Stack Research

**Domain:** Chrome Extension (Manifest V3) + Local Python Backend + Web DOM Automation
**Researched:** 2026-11-20
**Confidence:** HIGH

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

---
*Stack research for: Gemini Web Deep Research Bridge*
*Researched: 2026-11-20*
