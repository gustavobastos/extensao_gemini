# Requirements: Gemini Web Deep Research Bridge

**Defined:** 2026-11-20
**Core Value:** Executar pesquisas autônomas no Gemini Deep Research usando uma sessão autenticada real de usuário via Extensão Chrome (Manifest V3) sem disparar bloqueios anti-bot ou requerer automação externa de navegador/GUI.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Backend & Task Queue

- [x] **API-01**: Servidor FastAPI com banco SQLite local gerenciando ciclo de vida das tarefas (`pendente`, `em_progresso`, `concluida`, `falha`).
- [x] **API-02**: Endpoint `POST /tarefas` para enfileiramento de novos prompts de pesquisa e `GET /tarefas/{id}` para consulta de status e relatório.
- [x] **API-03**: Endpoints para a extensão: `GET /proxima-tarefa` (atômico), `POST /concluir-tarefa` (recebe Markdown + fontes) e `POST /falha-tarefa` (reporta erros).

### Chrome Extension Infrastructure

- [x] **EXT-01**: Manifesto Manifest V3 configurado com permissões mínimas necessárias (`alarms`, `tabs`, `storage`, e hosts `localhost:5000` e `gemini.google.com`).
- [x] **EXT-02**: Service Worker (`background.js`) que acorda via `chrome.alarms` (polling a cada 30s) e busca tarefas pendentes no backend local.
- [x] **EXT-03**: Gerenciamento de abas no Service Worker: abrir `https://gemini.google.com/app` em background ao receber tarefa e fechar a aba após confirmação de entrega do relatório.

### Gemini DOM Automation & Plan Approval

- [x] **DOM-01**: Content script (`content.js`) injetado que valida se o usuário está logado na interface do Gemini Web.
- [x] **DOM-02**: Seleção e ativação automática da ferramenta **Deep Research** na caixa de entrada do chat.
- [x] **DOM-03**: Preenchimento do prompt de pesquisa simulando eventos nativos de digitação (`InputEvent`) para compatibilidade com o framework do Gemini.
- [x] **DOM-04**: Detecção do card de plano de pesquisa intermediário gerado pelo Gemini e clique automático no botão de confirmação/início sem intervenção humana.

### Monitoring & Report Extraction

- [x] **DOM-05**: Monitoramento contínuo da geração assíncrona do relatório (suportando pesquisas de 5 a 20 minutos) sem travar a extensão.
- [x] **DOM-06**: Conversão do HTML do relatório final para Markdown limpo e estruturado (via biblioteca Turndown).
- [x] **DOM-07**: Extração e estruturação das fontes e links citados no relatório para inclusão no payload de retorno.

### Reliability & Error Handling

- [x] **REL-01**: Tratamento de timeouts e queda de rede com reporte automático para `POST /falha-tarefa`.
- [x] **REL-02**: Detecção de deslogamento ou redirecionamento para `accounts.google.com` com envio de código de erro `AUTH_REQUIRED`.

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### UI & Enhancements

- **UI-01**: Popup visual na extensão com indicador de status de conexão, toggle de polling e última tarefa executada.
- **QUEUE-01**: Sistema de prioridades na fila e cancelamento dinâmico de pesquisas em andamento.
- **EXPORT-01**: Exportação automática dos relatórios em PDF além de Markdown.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Automação via Playwright / Puppeteer / Selenium | Proibido para evitar bloqueios anti-bot e Cloudflare do Google |
| Automação por coordenadas de SO (PyAutoGUI) | Frágil a resolução de tela, dependente de foco de janela e não portátil |
| Edição manual do plano de pesquisa na UI | Objetivo do projeto é operação 100% autônoma e unattended |
| Armazenamento em nuvem distribuído | O projeto é focado em arquitetura e integração local (`localhost`) |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| API-01 | Phase 1 | Complete |
| API-02 | Phase 1 | Complete |
| API-03 | Phase 1 | Complete |
| EXT-01 | Phase 2 | Complete |
| EXT-02 | Phase 2 | Complete |
| EXT-03 | Phase 2 | Complete |
| DOM-01 | Phase 3 | Complete |
| DOM-02 | Phase 3 | Complete |
| DOM-03 | Phase 3 | Complete |
| DOM-04 | Phase 3 | Complete |
| DOM-05 | Phase 4 | Complete |
| DOM-06 | Phase 4 | Complete |
| DOM-07 | Phase 4 | Complete |
| REL-01 | Phase 5 | Complete |
| REL-02 | Phase 5 | Complete |

**Coverage:**
- v1 requirements: 15 total
- Mapped to phases: 15
- Unmapped: 0 ✓

---
*Requirements defined: 2026-11-20*
*Last updated: 2026-11-20 after initialization*
