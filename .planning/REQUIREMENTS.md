# Requirements: Gemini Web Deep Research Bridge

**Defined:** 2026-11-20
**Core Value:** Executar pesquisas autônomas no Gemini Deep Research usando uma sessão autenticada real de usuário via Extensão Chrome (Manifest V3) sem disparar bloqueios anti-bot ou requerer automação externa de navegador/GUI.

## Milestone v1.0 Requirements (Validated)

### Backend & Task Queue

- [x] **API-01**: Servidor FastAPI com banco SQLite local gerenciando ciclo de vida das tarefas (`pendente`, `em_progresso`, `concluida`, `falha`). *(Phase 1)*
- [x] **API-02**: Endpoint `POST /tarefas` para enfileiramento de novos prompts de pesquisa e `GET /tarefas/{id}` para consulta de status e relatório. *(Phase 1)*
- [x] **API-03**: Endpoints para a extensão: `GET /proxima-tarefa` (atômico), `POST /concluir-tarefa` (recebe Markdown + fontes) e `POST /falha-tarefa` (reporta erros). *(Phase 1)*

### Chrome Extension Infrastructure

- [x] **EXT-01**: Manifesto Manifest V3 configurado com permissões mínimas necessárias (`alarms`, `tabs`, `storage`, e hosts `localhost:5000` e `gemini.google.com`). *(Phase 2)*
- [x] **EXT-02**: Service Worker (`background.js`) que acorda via `chrome.alarms` (polling a cada 30s) e busca tarefas pendentes no backend local. *(Phase 2)*
- [x] **EXT-03**: Gerenciamento de abas no Service Worker: abrir `https://gemini.google.com/app` em background ao receber tarefa e fechar a aba após confirmação de entrega do relatório. *(Phase 2)*

### Gemini DOM Automation & Plan Approval

- [x] **DOM-01**: Content script (`content.js`) injetado que valida se o usuário está logado na interface do Gemini Web. *(Phase 3)*
- [x] **DOM-02**: Seleção e ativação automática da ferramenta **Deep Research** na caixa de entrada do chat. *(Phase 3)*
- [x] **DOM-03**: Preenchimento do prompt de pesquisa simulando eventos nativos de digitação (`InputEvent`) para compatibilidade com o framework do Gemini. *(Phase 3)*
- [x] **DOM-04**: Detecção do card de plano de pesquisa intermediário gerado pelo Gemini e clique automático no botão de confirmação/início sem intervenção humana. *(Phase 3)*

### Monitoring & Report Extraction

- [x] **DOM-05**: Monitoramento contínuo da geração assíncrona do relatório (suportando pesquisas de 5 a 20 minutos) sem travar a extensão. *(Phase 4)*
- [x] **DOM-06**: Conversão do HTML do relatório final para Markdown limpo e estruturado (via biblioteca Turndown). *(Phase 4)*
- [x] **DOM-07**: Extração e estruturação das fontes e links citados no relatório para inclusão no payload de retorno. *(Phase 4)*

### Reliability & Error Handling

- [x] **REL-01**: Tratamento de timeouts e queda de rede com reporte automático para `POST /falha-tarefa`. *(Phase 5)*
- [x] **REL-02**: Detecção de deslogamento ou redirecionamento para `accounts.google.com` com envio de código de erro `AUTH_REQUIRED`. *(Phase 5)*

---

## Milestone v1.1 Requirements (Active)

### Dashboard & Status Visualizer

- [x] **DASH-01**: Usuário pode acessar a interface gráfica Dashboard web diretamente pelo navegador em `http://localhost:5000/` servida pelo FastAPI. *(Phase 6)*
- [x] **DASH-02**: Usuário pode visualizar a lista de tarefas da fila com ID, prompt, timestamp e status atual (`pendente`, `em_progresso`, `concluida`, `falha`). *(Phase 6)*
- [x] **DASH-03**: Interface atualiza automaticamente o status das tarefas e execuções em tempo real via polling periódico. *(Phase 6)*

### Execution Details & Return Viewer

- [x] **DETAIL-01**: Usuário pode selecionar/clicar em uma tarefa para abrir a visualização detalhada da execução. *(Phase 6)*
- [x] **DETAIL-02**: Usuário pode visualizar o relatório final formatado com renderização visual de Markdown, metadados de execução e fontes/links citados navegáveis. *(Phase 6)*
- [x] **DETAIL-03**: Usuário pode visualizar mensagem explicativa de erro e logs de falha/timeout para tarefas que não concluíram com sucesso. *(Phase 6)*

### Queue Management & Task Removal

- [x] **QUEUE-01**: Usuário pode remover/cancelar tarefas da fila diretamente através de botão de ação na interface com confirmação visual. *(Phase 6)*
- [x] **QUEUE-02**: Endpoint REST `DELETE /tarefas/{id}` no backend FastAPI com remoção persistida e segura no banco SQLite. *(Phase 6)*

---

## Future Requirements (Deferred)

- **UI-POPUP-01**: Popup visual na extensão com indicador de status de conexão, toggle de polling e última tarefa executada.
- **QUEUE-PRIORITY-01**: Sistema de prioridades configurável na fila de tarefas.
- **EXPORT-01**: Exportação automática dos relatórios em PDF além de Markdown.

---

## Out of Scope

| Feature | Reason |
|---------|--------|
| Automação via Playwright / Puppeteer / Selenium | Proibido para evitar bloqueios anti-bot e Cloudflare do Google |
| Automação por coordenadas de SO (PyAutoGUI) | Frágil a resolução de tela, dependente de foco de janela e não portátil |
| Edição manual do plano de pesquisa na UI | Objetivo do projeto é operação 100% autônoma e unattended |
| Autenticação multi-usuário complexa na UI | Aplicação local de desenvolvimento single-tenant |

---

## Traceability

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
| DASH-01 | Phase 6 | Complete |
| DASH-02 | Phase 6 | Complete |
| DASH-03 | Phase 6 | Complete |
| DETAIL-01 | Phase 6 | Complete |
| DETAIL-02 | Phase 6 | Complete |
| DETAIL-03 | Phase 6 | Complete |
| QUEUE-01 | Phase 6 | Complete |
| QUEUE-02 | Phase 6 | Complete |

**Coverage:**
- v1.0 requirements: 15 (15 complete)
- v1.1 requirements: 8 (8 complete)
- Total coverage: 100% ✓
