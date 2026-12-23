# Cursor: You implement the DOMAIN layer for automation upgrades in Retail Network Simulator at <repo>. Follow AGENTS.md TDD: tests first where adding behavior. ## Your deliverables (create/modify files): 1. `src/domain/automationUnlockCatalog.ts` - ALL unlock IDs from this catalog with prereqs, costs in cents, minStage: Tier 1 (stall): auto-core 25_000, auto-slot-2 15_000, act-fill-to 35_000, scope-stall-five 45_000, cond-pending 40_000, preview-dry 20_000, log-detail 18_000, auto-slot-3 30_000. Mark cond-threshold, act-fixed-qty, scope-pick-one as included when auto-core owned (helper isUnlockGranted). Tier 2 (shop+): scope-full-catalog 120_000, cond-days-cover 180_000, param-from-demand 90_000, stats-window-7 150_000, stats-window-30 220_000, tier-abc 250_000, exclude-list 70_000, budget-daily 200_000, priority-queue 130_000, scope-per-store 160_000, scope-store-override 95_000, adapt-boost 110_000, auto-slot-5 80_000, auto-slot-10 350_000, template-presets 60_000, multi-policy-merge 45_000. Optional early buy on stall: cond-days-cover stallPremium 270_000 else 180_000 at shop; tier-abc 375_000 / 250_000. Export type AutomationUnlockId, AUTOMATION_UNLOCKS array, getUnlockDef, getUnlockCostCents(state), canPurchaseUnlock, listUnlockStatuses. 2. `src/domain/automationUnlocks.ts` - buyAutomationUnlock(state, id, {at, operationId}), hasAutomationUnlock, getMaxAutomationRuleSlots, exported from index. 3. Extend `src/domain/types.ts`: - automationUnlocks: AutomationUnlockId[] on SimulationState - salesRolling: Record<ProductId, number[]> (max 30 entries per product, daily sales qty) - Extend AutomationRule with optional: scope 'single'|'stallCatalog'|'fullCatalog'|'abc', excludeProductIds, targetStock, coverDays, demandFactor, orderMode 'fixed'|'fillTo'|'daysCover'|'demandFactor'|'statsAvg', considerPending, abc topA/a/b/cCoverDays, dailyBudgetCents, adaptBoostExtraDays, storeCoverDayBonus - Default legacy rules: scope single, orderMode fixed - New op type automation_unlock with unlockId, amountCents, description - DomainErrorCode: AUTOMATION_UNLOCK_NOT_AVAILABLE, AUTOMATION_RULE_SLOT_LIMIT 4. `src/domain/automationSalesStats.ts` - recordDailySales(state, sales[]), getAverageDailySales(state, productId, windowDays) 5. `src/domain/automationPolicy.ts` - expandRuleTargets, computeReplenishment for store+product+rule, uses getDailyDemand, pending orders, unlocks gating features 6. Refactor `src/domain/automation.ts`: - runAutomation: no-op without auto-core; stores list gated by scope-per-store (only stores[0] without); dedupe one order per store+product per run if multi-policy-merge unlocked; budget-daily per store; detailed descriptions if log-detail - previewAutomation(state, options) dry-run without spending if preview-dry... actually preview can always compute but UI gates button - setAutomationRule enforces slot limit 7. Tests: automationUnlocks.test.ts, automationPolicy.test.ts, update automation.test.ts for core gate and scope-stall-five 8. Update `src/domain/initialState.ts` automationUnlocks: [], salesRolling: {}, migrate rule to include scope:'single', orderMode:'fixed' 9. Update `src/test/fixtures.ts` with automationUnlocks: ['auto-core'] for tests that need automation to run OR update tests to pass unlocks 10. Update `src/domain/simulate.ts` to call recordDailySales at end of each day 11. Export all from domain/index.ts 12. Run npm run test on affected tests; fix failures. Do NOT implement UI. Do NOT commit. Return summary of files changed and any fixture test updates needed elsewhere.

- Дата: 2026-12-18 01:39 (локальное время)
- Сессия: `23f54372-8058-4f27-aae4-b8b3cd49d844`
- Родительская сессия: `456572bb-5c99-4465-b306-fa5b5ffa84ef`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/456572bb-5c99-4465-b306-fa5b5ffa84ef/subagents/23f54372-8058-4f27-aae4-b8b3cd49d844.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

You implement the DOMAIN layer for automation upgrades in Retail Network Simulator at <repo>.

Follow AGENTS.md TDD: tests first where adding behavior.

## Your deliverables (create/modify files):

1. `src/domain/automationUnlockCatalog.ts` - ALL unlock IDs from this catalog with prereqs, costs in cents, minStage:

Tier 1 (stall): auto-core 25_000, auto-slot-2 15_000, act-fill-to 35_000, scope-stall-five 45_000, cond-pending 40_000, preview-dry 20_000, log-detail 18_000, auto-slot-3 30_000. Mark cond-threshold, act-fixed-qty, scope-pick-one as included when auto-core owned (helper isUnlockGranted).

Tier 2 (shop+): scope-full-catalog 120_000, cond-days-cover 180_000, param-from-demand 90_000, stats-window-7 150_000, stats-window-30 220_000, tier-abc 250_000, exclude-list 70_000, budget-daily 200_000, priority-queue 130_000, scope-per-store 160_000, scope-store-override 95_000, adapt-boost 110_000, auto-slot-5 80_000, auto-slot-10 350_000, template-presets 60_000, multi-policy-merge 45_000.

Optional early buy on stall: cond-days-cover stallPremium 270_000 else 180_000 at shop; tier-abc 375_000 / 250_000.

Export type AutomationUnlockId, AUTOMATION_UNLOCKS array, getUnlockDef, getUnlockCostCents(state), canPurchaseUnlock, listUnlockStatuses.

2. `src/domain/automationUnlocks.ts` - buyAutomationUnlock(state, id, {at, operationId}), hasAutomationUnlock, getMaxAutomationRuleSlots, exported from index.

3. Extend `src/domain/types.ts`:
- automationUnlocks: AutomationUnlockId[] on SimulationState
- salesRolling: Record<ProductId, number[]> (max 30 entries per product, daily sales qty)
- Extend AutomationRule with optional: scope 'single'|'stallCatalog'|'fullCatalog'|'abc', excludeProductIds, targetStock, coverDays, demandFactor, orderMode 'fixed'|'fillTo'|'daysCover'|'demandFactor'|'statsAvg', considerPending, abc topA/a/b/cCoverDays, dailyBudgetCents, adaptBoostExtraDays, storeCoverDayBonus
- Default legacy rules: scope single, orderMode fixed
- New op type automation_unlock with unlockId, amountCents, description
- DomainErrorCode: AUTOMATION_UNLOCK_NOT_AVAILABLE, AUTOMATION_RULE_SLOT_LIMIT

4. `src/domain/automationSalesStats.ts` - recordDailySales(state, sales[]), getAverageDailySales(state, productId, windowDays)

5. `src/domain/automationPolicy.ts` - expandRuleTargets, computeReplenishment for store+product+rule, uses getDailyDemand, pending orders, unlocks gating features

6. Refactor `src/domain/automation.ts`:
- runAutomation: no-op without auto-core; stores list gated by scope-per-store (only stores[0] without); dedupe one order per store+product per run if multi-policy-merge unlocked; budget-daily per store; detailed descriptions if log-detail
- previewAutomation(state, options) dry-run without spending if preview-dry... actually preview can always compute but UI gates button
- setAutomationRule enforces slot limit

7. Tests: automationUnlocks.test.ts, automationPolicy.test.ts, update automation.test.ts for core gate and scope-stall-five

8. Update `src/domain/initialState.ts` automationUnlocks: [], salesRolling: {}, migrate rule to include scope:'single', orderMode:'fixed'

9. Update `src/test/fixtures.ts` with automationUnlocks: ['auto-core'] for tests that need automation to run OR update tests to pass unlocks

10. Update `src/domain/simulate.ts` to call recordDailySales at end of each day

11. Export all from domain/index.ts

12. Run npm run test on affected tests; fix failures.

Do NOT implement UI. Do NOT commit. Return summary of files changed and any fixture test updates needed elsewhere.

## 2. Ассистент

Implementing automation upgrades in the domain layer: exploring the codebase and existing automation types first.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Glob`: glob_pattern=src/domain/**/*.ts target_directory=<repo>
- `Grep`: path=<repo>/src/domain pattern=AutomationRule|runAutomation|automation

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/domain/automation.ts
- `Read`: path=<repo>/src/domain/automation.test.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/domain/simulate.ts
- `Read`: path=<repo>/src/domain/index.ts

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/test/fixtures.ts
- `Read`: path=<repo>/src/domain/demand.ts
- `Read`: path=<repo>/src/domain/simulate.test.ts limit=80
- `Read`: path=<repo>/src/domain/initialState.test.ts
- `Grep`: path=<repo> pattern=automation|runAutomation glob=**/*.test.*

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=automationUnlock|auto-core|scope-stall
- `Read`: path=<repo>/src/domain/simulate.test.ts offset=100
- `Glob`: glob_pattern=**/storage/**/*.ts target_directory=<repo>

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/storage/validate.ts
- `Read`: path=<repo>/src/storage/persistence.ts limit=120
- `Glob`: glob_pattern=docs/**/* target_directory=<repo>

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo>/docs/plans pattern=auto-core|automation|unlock

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/docs/plans/02-дополнительные-фичи.md

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=auto-slot|stallPremium|isUnlockGranted
- `Grep`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts pattern=AUTOMATION_UNLOCK

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts pattern=prereq|auto-core|listUnlockStatuses

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/456572bb-5c99-4465-b306-fa5b5ffa84ef/456572bb-5c… offset=8 limit=5

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/456572bb-5c99-4465-b306-fa5b5ffa84ef/subagents/0… limit=3

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/stages.ts
- `Grep`: path=<repo>/src/domain pattern=upgrade|register glob=*.ts

</details>

## 14. Ассистент

Implementing domain layer with TDD: writing tests, then core modules.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Write`: path=<repo>/src/domain/automationUnlocks.test.ts
- `Write`: path=<repo>/src/domain/automationPolicy.test.ts

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/types.ts limit=120

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo>/src/domain/types.ts pattern=AutomationUnlockId
- `Read`: path=<repo>/src/domain/types.ts offset=165

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/types.ts
- `StrReplace`: path=<repo>/src/domain/types.ts
- `Write`: path=<repo>/src/domain/automationUnlockCatalog.ts

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockCatalog.ts
- `Write`: path=<repo>/src/domain/automationUnlocks.ts
- `Write`: path=<repo>/src/domain/automationSalesStats.ts
- `Write`: path=<repo>/src/domain/automationPolicy.ts

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.ts
- `Write`: path=<repo>/src/domain/automation.ts

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/test/fixtures.ts
- `StrReplace`: path=<repo>/src/domain/initialState.ts
- `StrReplace`: path=<repo>/src/domain/simulate.ts
- `StrReplace`: path=<repo>/src/domain/simulate.ts
- `StrReplace`: path=<repo>/src/domain/index.ts

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/storage/validate.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/automation.test.ts
- `StrReplace`: path=<repo>/src/domain/simulate.test.ts

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockCatalog.ts
- `StrReplace`: path=<repo>/src/domain/simulate.test.ts
- `StrReplace`: path=<repo>/src/domain/initialState.test.ts
- `Shell`: command=cd <repo> && npm run test -- --run src/domain/automationUnlocks.test.ts src/domain/automationPolicy.… description=Run affected domain and storage tests

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockCatalog.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.test.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.test.ts
- `StrReplace`: path=<repo>/src/domain/automationPolicy.test.ts
- `Shell`: command=cd <repo> && npm run test -- --run 2>&1 description=Run full test suite

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npm run typecheck 2>&1 description=Run TypeScript typecheck
- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/automationUnlockCatalog.ts
- `Read`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx limit=20

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npm run typecheck 2>&1 description=Re-run typecheck after catalog fix

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo>/src/ui pattern=ScreenProps|AutomationUpgradeTree

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx offset=40 limit=65

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/components/AutomationUpgradeTree.tsx
- `Read`: path=<repo>/src/ui/components/AutomationUpgradeTree.test.tsx limit=35

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npm run typecheck 2>&1 description=Verify typecheck passes

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: path=<repo>/src pattern=automationUnlocks|salesRolling

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/index.ts

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/index.ts

</details>

## 35. Ассистент

## Summary — domain automation upgrades

### New files
| File | Role |
|------|------|
| `src/domain/automationUnlockCatalog.ts` | 27 unlock defs, `isUnlockGranted` (core bundles `cond-threshold`, `act-fixed-qty`, `scope-pick-one`), costs incl. stall premium for `cond-days-cover` / `tier-abc`, `canPurchaseUnlock`, `listUnlockStatuses` |
| `src/domain/automationUnlocks.ts` | `buyAutomationUnlock`, `hasAutomationUnlock`, `getMaxAutomationRuleSlots` (1→2→3→5→10) |
| `src/domain/automationSalesStats.ts` | `recordDailySales`, `getAverageDailySales` (30-day cap) |
| `src/domain/automationPolicy.ts` | `normalizeAutomationRule`, `expandRuleTargets`, `computeReplenishment` |
| `src/domain/automationUnlocks.test.ts` | Catalog purchase / slots |
| `src/domain/automationPolicy.test.ts` | Scope, fill-to, pending, days-cover |

### Modified
- **`types.ts`** — `automationUnlocks`, `salesRolling`, extended `AutomationRule`, `automation_unlock` op, new error codes  
- **`automation.ts`** — `auto-core` gate, `scope-per-store`, `multi-policy-merge` dedupe, `budget-daily`, `log-detail`, `previewAutomation`, slot limit in `setAutomationRule`  
- **`simulate.ts`** — `recordDailySales` each simulated day  
- **`initialState.ts`** / **`fixtures.ts`** — empty unlocks + rolling sales; default rule `scope`/`orderMode`  
- **`index.ts`** — exports  
- **`totals.ts`** — `automation_unlock` cash effects  
- **`storage/validate.ts`** — migration defaults + rule normalization  
- **Tests:** `automation.test.ts` (core gate, `scope-stall-five`), `simulate.test.ts`, `initialState.test.ts`

### Fixture / test notes elsewhere
- Any scenario that expects **`runAutomation`** or simulate auto-orders needs **`automationUnlocks: ['auto-core']`** (updated in `automation.test.ts`, `simulate.test.ts`; UI tests already set this).  
- **`createTestSimulation()`** now includes `automationUnlocks: []` and `salesRolling: {}` — sufficient for non-automation tests.

### Verification
- **`npm run test`** — 152 passed  
- **`npm run typecheck`** — green (one-line UI fix: `AutomationUpgradeTree` uses `Pick<ScreenProps, 'state' | 'runDomainAction'>` so parallel UI work typechecks)

### Not done (per scope)
- No UI beyond that props tweak; no commit.  
- App/wiring for unlock purchases is via existing UI `runDomainAction` → `buyAutomationUnlock`.  
- Optional: `OPERATION_LABELS` for `automation_unlock` in UI constants (subagent scope).

