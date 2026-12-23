# Cursor: Continue Plan 01 MVP domain at <repo>. Follow AGENTS.md: TDD strictly. Domain only in src/domain/ (+ update fixtures if needed). Do NOT touch ui/ or storage/. Previous wave already added: day, automationRules, adaptation, 5 SKU catalog, applyWithdraw, totals/reconcile. Existing tests must stay green. ## Implement with tests ### 1. Demand helpers (src/domain/demand.ts) - `getDailyDemand(state, productId): number` = round(baseline * multiplier), min 0 - `updateAdaptationAfterSales(state, sales: {productId, quantity}[]): SimulationState` Simple rule: for each product with sales, nudge multiplier toward recent volume vs baseline (e.g. multiplier = clamp(0.5..2.0, 0.7*old + 0.3*(sold/baseline))). Only future demand; does not rewrite ops. - `resetAdaptation(state): SimulationState` — restore multipliers to 1 and baselineDemand to initial defaults (export DEFAULT_BASELINE_DEMAND or re-read from createInitialState pattern). ### 2. Automation (src/domain/automation.ts) - `setAutomationRule(state, rule: AutomationRule): SimulationState` — upsert by id - `runAutomation(state, { at, idFactory: () => string }): SimulationState` For each enabled rule, for each store: if stock(product) < minStock, try applySupply with orderQty (use applySupply from operations). On success, append AutomationOperation linking relatedOperationId to the supply op. On insufficient cash, skip that rule/store (optionally still log — prefer skip silently or with automation op describing failure; pick one and test it — prefer: no ops if can't afford). - Export helpers used by simulate. ### 3. Simulate N days (src/domain/simulate.ts) - `simulateDays(state, { days: number, idFactory, nowIso? }): SimulationState` For each day 1..N: 1. For each store × each catalog product: demand = getDailyDemand; sell min(demand, stock) via applySale if qty>0; track sales for adaptation; if demand > stock and stock>0 partial sale (already); if stock=0 skip (no alert op required for MVP). 2. runAutomation after day's sales (restock for next day) 3. day += 1 4. After all days: updateAdaptationAfterSales with aggregated sales from the simulation Document: partial sales when stock < demand; adaptation applied once at end of batch for future sims. ### 4. Stages (src/domain/stages.ts) Constants for thresholds (document in comments): - stall → shop: ownerCash+storeCash total >= 50000 cents (500₽) OR day >= 5 OR cumulative revenue >= 20000 — pick clear thresholds and stick to them - shop → network: higher bar e.g. total cash >= 150000 OR day >= 15 OR revenue >= 80000 APIs: - `getStageRequirements(stage): StageRequirement[]` with { id, label, met: boolean computed separately } - `evaluateStageProgress(state): { current, next, requirements: {id,label,met}[], canUpgrade: boolean }` - `upgradeStage(state): SimulationState` — throws DomainError if !canUpgrade; on upgrade: - stall→shop: stage=shop, expand catalog to 10 SKUs (add 5 more Russian products), keep stores - shop→network: stage=network, expand catalog to 20 SKUs, ensure >=2 stores (add second store with some starting cash if only 1) - network: cannot upgrade further Add DomainErrorCode if needed e.g. `STAGE_REQUIREMENTS_NOT_MET`, `ALREADY_MAX_STAGE`. Catalog expansion: keep existing products; append new ones with unique ids; extend baselineDemand for new SKUs (multipliers default 1). ### 5. Re-exports Update src/domain/index.ts if it exists. ## Constraints - TDD each module - Russian messages for DomainError - Immutable updates - Run `npm run test` and `npm run typecheck`; fix failures in your scope - Do not commit - Do not rewrite SimulatorPage ## Return Files changed, APIs, thresholds chosen, test counts, notes for UI wiring.

- Дата: 2026-12-17 18:29 (локальное время)
- Сессия: `20432364-e91e-4674-824f-81703f23c3e1`
- Родительская сессия: `23f39203-1cf9-4830-8966-e10898063873`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/23f39203-1cf9-4830-8966-e10898063873/subagents/20432364-e91e-4674-824f-81703f23c3e1.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Continue Plan 01 MVP domain at <repo>.

Follow AGENTS.md: TDD strictly. Domain only in src/domain/ (+ update fixtures if needed). Do NOT touch ui/ or storage/.

Previous wave already added: day, automationRules, adaptation, 5 SKU catalog, applyWithdraw, totals/reconcile. Existing tests must stay green.

## Implement with tests

### 1. Demand helpers (src/domain/demand.ts)
- `getDailyDemand(state, productId): number` = round(baseline * multiplier), min 0
- `updateAdaptationAfterSales(state, sales: {productId, quantity}[]): SimulationState`
  Simple rule: for each product with sales, nudge multiplier toward recent volume vs baseline (e.g. multiplier = clamp(0.5..2.0, 0.7*old + 0.3*(sold/baseline))). Only future demand; does not rewrite ops.
- `resetAdaptation(state): SimulationState` — restore multipliers to 1 and baselineDemand to initial defaults (export DEFAULT_BASELINE_DEMAND or re-read from createInitialState pattern).

### 2. Automation (src/domain/automation.ts)
- `setAutomationRule(state, rule: AutomationRule): SimulationState` — upsert by id
- `runAutomation(state, { at, idFactory: () => string }): SimulationState`
  For each enabled rule, for each store: if stock(product) < minStock, try applySupply with orderQty (use applySupply from operations). On success, append AutomationOperation linking relatedOperationId to the supply op. On insufficient cash, skip that rule/store (optionally still log — prefer skip silently or with automation op describing failure; pick one and test it — prefer: no ops if can't afford).
- Export helpers used by simulate.

### 3. Simulate N days (src/domain/simulate.ts)
- `simulateDays(state, { days: number, idFactory, nowIso? }): SimulationState`
  For each day 1..N:
  1. For each store × each catalog product: demand = getDailyDemand; sell min(demand, stock) via applySale if qty>0; track sales for adaptation; if demand > stock and stock>0 partial sale (already); if stock=0 skip (no alert op required for MVP).
  2. runAutomation after day's sales (restock for next day)
  3. day += 1
  4. After all days: updateAdaptationAfterSales with aggregated sales from the simulation
  Document: partial sales when stock < demand; adaptation applied once at end of batch for future sims.

### 4. Stages (src/domain/stages.ts)
Constants for thresholds (document in comments):
- stall → shop: ownerCash+storeCash total >= 50000 cents (500₽) OR day >= 5 OR cumulative revenue >= 20000 — pick clear thresholds and stick to them
- shop → network: higher bar e.g. total cash >= 150000 OR day >= 15 OR revenue >= 80000

APIs:
- `getStageRequirements(stage): StageRequirement[]` with { id, label, met: boolean computed separately }
- `evaluateStageProgress(state): { current, next, requirements: {id,label,met}[], canUpgrade: boolean }`
- `upgradeStage(state): SimulationState` — throws DomainError if !canUpgrade; on upgrade:
  - stall→shop: stage=shop, expand catalog to 10 SKUs (add 5 more Russian products), keep stores
  - shop→network: stage=network, expand catalog to 20 SKUs, ensure >=2 stores (add second store with some starting cash if only 1)
  - network: cannot upgrade further

Add DomainErrorCode if needed e.g. `STAGE_REQUIREMENTS_NOT_MET`, `ALREADY_MAX_STAGE`.

Catalog expansion: keep existing products; append new ones with unique ids; extend baselineDemand for new SKUs (multipliers default 1).

### 5. Re-exports
Update src/domain/index.ts if it exists.

## Constraints
- TDD each module
- Russian messages for DomainError
- Immutable updates
- Run `npm run test` and `npm run typecheck`; fix failures in your scope
- Do not commit
- Do not rewrite SimulatorPage

## Return
Files changed, APIs, thresholds chosen, test counts, notes for UI wiring.

## 2. Ассистент

I'll continue the MVP domain work with TDD—first inspecting the existing domain modules and tests so new demand/automation/simulate/stages APIs fit cleanly.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `GetDynamicTools`: namespace, toolName
- `Glob`: glob_pattern=src/domain/**/*.{ts,tsx} target_directory=<repo>
- `Glob`: glob_pattern=docs/**/*Plan*01* target_directory=<repo>
- `Grep`: path=<repo> pattern=demand|automation|simulate|stages|Adaptation|AutomationRule|Stage glob=*.{ts,tsx,md}

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/domain/operations.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/domain/index.ts
- `Read`: path=<repo>/docs/plans/01-обязательная-база.md
- `Read`: path=<repo>/src/test/fixtures.ts

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/initialState.test.ts
- `Read`: path=<repo>/src/domain/totals.ts
- `Read`: path=<repo>/src/domain/operations.test.ts limit=80
- `Grep`: path=<repo>/docs pattern=DomainError|getStock|stockQuantity|DEFAULT_BASELINE
- `Shell`: command=npm run test -- --reporter=dot 2>&1 | tail -40 description=Run existing tests baseline

</details>

## 5. Ассистент

Existing suite is green (23 tests). Next I'll add failing demand tests, then implement the helpers.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Write`: path=<repo>/src/domain/demand.test.ts

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/demand.ts

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/initialState.ts
- `Shell`: command=npm run test -- src/domain/demand.test.ts --reporter=dot 2>&1 | tail -30 description=Run demand tests

</details>

## 8. Ассистент

Demand is green. Next up: automation tests and implementation.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `Write`: path=<repo>/src/domain/automation.test.ts

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/automation.ts

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/domain/automation.test.ts --reporter=dot 2>&1 | tail -40 description=Run automation tests

</details>

## 11. Ассистент

The failure was the test expecting empty stock after a silent skip; I'll align that assertion with the unchanged input.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `Write`: path=<repo>/src/domain/simulate.test.ts

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/simulate.ts

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/domain/automation.test.ts src/domain/simulate.test.ts --reporter=dot 2>&1 | tail -50 description=Run automation and simulate tests

</details>

## 14. Ассистент

Automation and simulate are green. Implementing stages next.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `StrReplace`: path=<repo>/src/domain/types.ts
- `Write`: path=<repo>/src/domain/stages.test.ts

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/stages.ts

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/index.ts
- `Shell`: command=npm run test -- --reporter=dot 2>&1 | tail -60 description=Run full test suite

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run typecheck 2>&1 | tail -30 description=Run TypeScript typecheck
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- --reporter=verbose 2>&1 | rg -e '✓|PASS|Tests ' | tail -80 description=Count tests per file
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 20. Ассистент

MVP domain modules are in place under TDD. **61 tests** and **typecheck** are green.

### Files changed
| File | Change |
|------|--------|
| `src/domain/demand.ts` | **new** — demand + adaptation |
| `src/domain/demand.test.ts` | **new** (6) |
| `src/domain/automation.ts` | **new** — rules + run |
| `src/domain/automation.test.ts` | **new** (7) |
| `src/domain/simulate.ts` | **new** — N-day batch |
| `src/domain/simulate.test.ts` | **new** (4) |
| `src/domain/stages.ts` | **new** — thresholds + upgrade |
| `src/domain/stages.test.ts` | **new** (10) |
| `src/domain/types.ts` | `STAGE_REQUIREMENTS_NOT_MET`, `ALREADY_MAX_STAGE` |
| `src/domain/initialState.ts` | baselines from `DEFAULT_BASELINE_DEMAND` |
| `src/domain/index.ts` | re-exports |
| Fixtures | unchanged (already sufficient) |

### APIs
- **Demand:** `getDailyDemand`, `updateAdaptationAfterSales`, `resetAdaptation`, `DEFAULT_BASELINE_DEMAND`
- **Automation:** `setAutomationRule`, `runAutomation`, `getStoreStockQuantity` — unaffordable orders skip with **no ops**
- **Simulate:** `simulateDays({ days, idFactory, nowIso? })` — sales → automation → `day++`; adaptation **once at end**
- **Stages:** `getStageRequirements`, `evaluateStageProgress`, `upgradeStage`, `STAGE_THRESHOLDS`, extras catalogs

### Thresholds (OR)
- **stall→shop:** total cash ≥ **50 000** OR day ≥ **5** OR revenue ≥ **20 000**
- **shop→network:** total cash ≥ **150 000** OR day ≥ **15** OR revenue ≥ **80 000**
- Upgrade: 5→10→20 SKUs; network adds `store-2` with **10 000** cash if only one store

### Test counts
- This wave: **27** new domain tests  
- Suite: **61** passed (was 23 at start of this wave; storage/UI also present)  
- `npm run test` + `npm run typecheck` OK

### UI wiring notes
- **Симулировать N дней** → `simulateDays` + `idFactory` (e.g. `crypto.randomUUID`)
- **Автоматизация** → `setAutomationRule`; history already has `automation` + `relatedOperationId`
- **Адаптация** → show multipliers/baselines; reset via `resetAdaptation`
- **Этапы** → `evaluateStageProgress` for checklist + `canUpgrade`; button → `upgradeStage` (catch Russian `DomainError`)

