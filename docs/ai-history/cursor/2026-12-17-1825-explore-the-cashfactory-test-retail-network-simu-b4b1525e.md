# Cursor: Explore the CashFactory-Test retail network simulator repo at <repo>. Goal: understand what already exists vs what's needed for MVP from docs/plans/01-обязательная-база.md. Please investigate thoroughly (medium): 1. Read docs/plans/01-обязательная-база.md fully and summarize the MVP acceptance criteria / vertical slice. 2. List current src/ structure and what domain/storage/ui/app already implement. 3. List existing tests in src/**/*.test.ts(x). 4. Check package.json scripts and whether the project already builds/runs. 5. Note any stubs, TODOs, or incomplete pieces related to supply/sale/stock/cash/owner withdrawal/localStorage/JSON import-export/stages. Return a concise structured report: - MVP scope from plan 01 (bullet list of must-haves) - Already implemented (with file paths) - Missing / incomplete for MVP - Recommended implementation order for TDD vertical slice - Key types/functions that already exist (names + paths)

- Дата: 2026-12-17 18:25 (локальное время)
- Сессия: `b4b1525e-1203-4c44-ae24-a3f0469b170b`
- Родительская сессия: `23f39203-1cf9-4830-8966-e10898063873`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/23f39203-1cf9-4830-8966-e10898063873/subagents/b4b1525e-1203-4c44-ae24-a3f0469b170b.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Explore the CashFactory-Test retail network simulator repo at <repo>.

Goal: understand what already exists vs what's needed for MVP from docs/plans/01-обязательная-база.md.

Please investigate thoroughly (medium):
1. Read docs/plans/01-обязательная-база.md fully and summarize the MVP acceptance criteria / vertical slice.
2. List current src/ structure and what domain/storage/ui/app already implement.
3. List existing tests in src/**/*.test.ts(x).
4. Check package.json scripts and whether the project already builds/runs.
5. Note any stubs, TODOs, or incomplete pieces related to supply/sale/stock/cash/owner withdrawal/localStorage/JSON import-export/stages.

Return a concise structured report:
- MVP scope from plan 01 (bullet list of must-haves)
- Already implemented (with file paths)
- Missing / incomplete for MVP
- Recommended implementation order for TDD vertical slice
- Key types/functions that already exist (names + paths)

## 2. Ассистент

I'll compare the MVP plan against the current codebase: reading the plan, mapping `src/`, and checking tests and scripts.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Read`: path=<repo>/docs/plans/01-обязательная-база.md
- `Glob`: glob_pattern=**/*.{ts,tsx} target_directory=<repo>/src
- `Read`: path=<repo>/package.json
- `Grep`: path=<repo>/src pattern=TODO|FIXME|stub|not implemented|throw new Error\(['\"]Not glob=*.{ts,tsx}

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/domain/operations.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/domain/index.ts
- `Read`: path=<repo>/src/domain/money.ts
- `Read`: path=<repo>/src/domain/stageLabels.ts
- `Read`: path=<repo>/src/ui/SimulatorPage.tsx
- `Read`: path=<repo>/src/app/App.tsx
- `Glob`: glob_pattern=**/storage/**/* target_directory=<repo>
- `Grep`: path=<repo> pattern=TODO|FIXME|XXX|HACK|stub|заглуш|не реализ|WIP|NotImplemented|coming soon glob=*.{ts,tsx,md}

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Read`: path=<repo>/src/domain/operations.test.ts
- `Read`: path=<repo>/src/domain/money.test.ts
- `Read`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `Read`: path=<repo>/src/app/App.test.tsx
- `Read`: path=<repo>/src/test/fixtures.ts
- `Read`: path=<repo>/README.md limit=80
- `Glob`: glob_pattern=**/* target_directory=<repo>/src
- `Shell`: command=npm run check && npm run build description=Run full check and production build

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test && npm run typecheck && npm run lint && npm run build description=Run tests, typecheck, lint, build
- `Grep`: path=<repo>/src pattern=applyWithdraw|withdraw|localStorage|import|export|adaptation|automation|simulate|advanceStage|ownerCash glob=*.{ts,tsx}
- `Read`: path=<repo>/README.md offset=80
- `Glob`: glob_pattern=**/* target_directory=<repo>/docs

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 7. Ассистент

## MVP scope from plan 01 (must-haves)

Vertical slice the reviewer must complete: supply → sale → rule → bulk flow → reconciliation → stage → behavior change after data; progress survives reload; README/screenshots/AI history ready.

**B1–B10 must-haves:**
- **B1** Catalog (5 SKU at stall), manual supply/sale, clear domain errors in UI
- **B2** Manual stage upgrade stall→shop→network; thresholds in domain+UI; catalog 5→10→20; network ≥2 stores; stage diagrams
- **B3** Operations with `storeId`; network filter by store
- **B4** KPI + owner withdraw (store cash ≠ owner cash)
- **B5** Tables with search/filter; period totals + cash reconciliation
- **B6** Simulate N days (demand-aware, stock-limited)
- **B7** Auto-order rule + visible automation log linked to supply
- **B8** Demand adaptation params UI + reset (future-only)
- **B9** localStorage autosave (key+schema version) + JSON import/export
- **B10** README completeness, screenshots, AI history
- **UI shell:** top nav + 7 screens (Обзор, Схема, Операции, Итоги, Автоматизация, Адаптация, Этапы) + stage diagrams

---

## Already implemented (with paths)

| Area | What exists |
|------|-------------|
| **Domain types** | Full op union (`supply`/`sale`/`withdraw`/`automation`), stages, stores, catalog, `ownerCashCents`, `DomainError` — `<repo>/src/domain/types.ts` |
| **Supply/sale** | `applySupply`, `applySale` with cash/stock invariants — `src/domain/operations.ts` |
| **Initial state** | Stall, 1 store, **1 SKU** (milk), cash 100₽ — `src/domain/initialState.ts` |
| **Money/labels** | `formatMoney`, `getStageLabel` — `src/domain/money.ts`, `stageLabels.ts` |
| **UI slice** | Single-page ops: KPI, qty, supply/sale, stock+ops tables, domain errors — `src/ui/SimulatorPage.tsx` |
| **App shell** | Ant Design layout + theme — `src/app/App.tsx`, `src/main.tsx` |
| **Test infra** | `renderUi`, fixtures, `setQuantity` — `src/test/*` |
| **storage/** | Empty placeholder only — `src/storage/.gitkeep` |

**Build/run:** `test` (9/9), `typecheck`, `lint`, `build` all green. `npm run check` fails on Prettier for docs/mockups/plans only (not `src/`). Scripts: `dev`, `build`, `preview`, `test`, `test:watch`, `check`, etc. in `package.json`.

---

## Missing / incomplete for MVP

| Gap | Status |
|-----|--------|
| **Withdraw** | Types exist; **no** `applyWithdraw`, no UI action |
| **Catalog 5 SKU** | Only 1 product; no product picker |
| **Stages upgrade** | Labels only; no conditions, upgrade, catalog growth, multi-store |
| **Automation / adaptation / day / simulate N** | Types partial; **not in state model**; no logic/UI |
| **Period totals / reconciliation** | Missing |
| **Search/filter/pagination** | Missing |
| **7-screen nav + diagrams** | Single undifferentiated page |
| **localStorage / JSON I/O** | Folder empty |
| **README for hand-in** | Quick start only (~39 lines); no state/adaptation/reset docs |
| **Code TODOs** | None in `src/` — gaps are absences, not marked stubs |

State still lacks plan fields: `automationRules[]`, `adaptation`, `day`.

---

## Existing tests (`src/**/*.test.ts(x)`)

| File | Coverage |
|------|----------|
| `src/domain/operations.test.ts` | supply/sale happy path + insufficient cash/stock |
| `src/domain/money.test.ts` | `formatMoney` |
| `src/ui/SimulatorPage.test.tsx` | initial KPI, supply flow, sale + stock error |
| `src/app/App.test.tsx` | mounts shell with supply/sale buttons |

No storage, withdraw, stages, automation, adaptation, or multi-screen tests.

---

## Recommended TDD order (aligns with plan §порядок)

1. **UI nav scaffold** — 7 empty screens + stage diagram stubs  
2. **`applyWithdraw`** + ops table money columns + UI button  
3. **Period totals + reconciliation** helpers + Итоги screen  
4. **Catalog 5 SKU** + product select on supply/sale  
5. **`storage/`** load/save/version/import/export + wire App  
6. **Demand + simulate N days**  
7. **Automation rule + log**  
8. **Adaptation + reset UI**  
9. **Stages** (thresholds, upgrade, catalog/stores/diagrams)  
10. **Search/filter** + responsive polish  
11. **README / screenshots / AI history**

---

## Key types/functions already present

| Name | Path |
|------|------|
| `SimulationState`, `StoreState`, `Product`, `BusinessStage` | `src/domain/types.ts` |
| `SupplyOperation`, `SaleOperation`, `WithdrawOperation`, `AutomationOperation` | `src/domain/types.ts` |
| `DomainError`, `DomainErrorCode` | `src/domain/types.ts` |
| `applySupply`, `applySale`, `SupplyInput`, `SaleInput` | `src/domain/operations.ts` |
| `createInitialState` | `src/domain/initialState.ts` |
| `formatMoney` | `src/domain/money.ts` |
| `getStageLabel` | `src/domain/stageLabels.ts` |
| `SimulatorPage` | `src/ui/SimulatorPage.tsx` |
| `App` | `src/app/App.tsx` |
| `createTestSimulation`, `milkProduct` | `src/test/fixtures.ts` |
| `renderUi`, `setQuantity` | `src/test/render.tsx`, `form.ts` |

**Bottom line:** solid foundation for supply/sale accounting (~vertical slice start). Most of plan 01 (withdraw through persist, multi-screen UX, stages/automation/adaptation) is still to build; types already anticipate withdraw/automation.

