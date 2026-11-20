---
phase: 06
slug: dashboard-web-visualiza-o-de-execu-es-e-gerenciamento-de-fil
status: draft
shadcn_initialized: false
preset: none
created: 2026-11-20
---

# Phase 06 — UI Design Contract

> Visual and interaction contract for frontend phases. Generated for Phase 6 (Dashboard Web, Visualização de Execuções e Gerenciamento de Fila), verified by gsd-ui-checker.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none |
| Preset | not applicable |
| Component library | none (Tailwind CSS CDN + Vanilla JS + marked.js) |
| Icon library | Lucide Icons (CDN) / Inline SVGs |
| Font | Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif |

---

## Spacing Scale

Declared values (must be multiples of 4):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Icon gaps, inline badge padding, status dot margin |
| sm | 8px | Compact element spacing, filter pills gap, card internal padding |
| md | 16px | Default card padding, list item gaps, header action spacing |
| lg | 24px | Section padding, panel header padding, modal internal padding |
| xl | 32px | Layout split division gap, major container padding |
| 2xl | 48px | Empty state top/bottom spacing, view margins |
| 3xl | 64px | Page-level outer bounds spacing |

Exceptions: none

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Display | 24px | 600 (semibold) | 1.2 |
| Heading | 18px | 600 (semibold) | 1.2 |
| Body | 14px | 400 (regular) | 1.5 |
| Label | 12px | 400 (regular) | 1.4 |

> Note: Constrained to exactly 4 font sizes (12px, 14px, 18px, 24px) and exactly 2 font weights (400 regular, 600 semibold) to ensure optimal visual rhythm without noise.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#0f172a` (slate-900) | App background, base page canvas, modal backdrops |
| Secondary (30%) | `#1e293b` (slate-800) | Cards, sidebar list container, detail panel, borders (`#334155`), header bar |
| Accent (10%) | `#3b82f6` (blue-500) | Reserved for specific elements only (see below) |
| Destructive | `#ef4444` (red-500) | Delete buttons, confirm deletion modal button, error callout border/badge |

Accent reserved for:
- Primary CTA button ("Copiar Relatório Markdown")
- Active filter pill state indicator ("Todas", "Concluídas", etc.)
- Active/selected task border highlight in the sidebar list
- Auto-refresh toggle active switch state
- Focus rings for keyboard navigation

Semantic Status Indicators:
- `pendente`: Background `#78350f` (amber-900/40), Text `#fde68a` (amber-200), Border `#d97706` (amber-600)
- `em_progresso`: Background `#1e3a8a` (blue-900/40), Text `#bfdbfe` (blue-200), Border `#3b82f6` (blue-500) with pulse animation dot
- `concluida`: Background `#064e3b` (emerald-900/40), Text `#a7f3d0` (emerald-200), Border `#10b981` (emerald-500)
- `falha`: Background `#7f1d1d` (red-900/40), Text `#fecaca` (red-200), Border `#ef4444` (red-500)

---

## Visual Hierarchy & Layout Contract

- **Primary Screen Focal Point:** The Detail Report View in the right panel (`#detail-panel`), showcasing the rendered Markdown output, cited source cards, and execution metrics.
- **Master-Detail Split:** 
  - Left Panel (width: 380px-420px on desktop, collapsible/stackable on mobile):
    - Top: System branding header + Auto-refresh switch + Metrics counters (Total, Pendentes, Em Progresso, Concluídas, Falhas).
    - Subheader: Status filter pills.
    - Body: Scrollable list of task cards with prompt preview, status pill, timestamp, and quick-action delete button.
  - Right Panel (flex-1):
    - Header: Full prompt title, status badge, execution timestamps, duration counter.
    - Action Bar: "Copiar Relatório Markdown" button and "Excluir Tarefa" button.
    - Sources Section: Horizontal list of interactive chips for cited domains/URLs.
    - Report Container: Rendered Markdown formatted with clean typography (code blocks, tables, lists).
- **Accessibility:** All icon-only buttons include descriptive `aria-label` attributes and tooltip titles.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | Copiar Relatório Markdown |
| Secondary CTA | Excluir Tarefa |
| Empty list heading | Nenhuma pesquisa registrada |
| Empty list body | A fila de pesquisas está vazia no momento. Envie uma nova requisição via API POST /tarefas para iniciar o processamento autônomo. |
| Empty selection heading | Nenhuma pesquisa selecionada |
| Empty selection body | Selecione uma tarefa na lista lateral para inspecionar os detalhes, fontes citadas e o relatório completo. |
| Error state callout | Falha na Execução: [codigo_erro]. Houve uma interrupção durante a automação no Gemini Web. Verifique os logs e repita a requisição. |
| Destructive confirmation | Excluir Tarefa: Tem certeza que deseja remover esta pesquisa permanentemente da fila? Esta ação não pode ser desfeita. |
| Auto-refresh active | Atualização automática ativa (4s) |
| Auto-refresh paused | Atualização automática pausada |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required |
| third-party | none | not required |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-11-20
