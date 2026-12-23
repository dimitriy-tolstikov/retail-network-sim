# Cursor: You are implementing Plan 01 MVP domain core for the Retail Network Simulator at <repo>. Follow AGENTS.md strictly: TDD (failing test → minimal code → green). Domain code in src/domain/ must NOT import React/Ant/localStorage. ## Your scope ONLY (do not touch ui/ or storage/) Implement these domain pieces with tests in src/domain/**/*.test.ts: ### 1. Extend SimulationState (types.ts + initialState.ts) Add to SimulationState: - `day: number` (starts at 1) - `automationRules: AutomationRule[]` - `adaptation: AdaptationState` Define: ```ts interface AutomationRule { id: string productId: string minStock: number // threshold: if stock < minStock → order orderQty: number enabled: boolean } interface AdaptationState { // demand multiplier per productId (1 = baseline) demandMultipliers: Record<string, number> // baseline daily demand units per productId baselineDemand: Record<string, number> } ``` ### 2. Catalog 5 SKU at stall Update createInitialState() to have exactly 5 products (Russian names, sensible cost/price in cents). Keep milk as first or replace with a coherent set. Default automation rule for first product (enabled: false or true with minStock=5, orderQty=10 — document choice). Default adaptation: baselineDemand ~3-8/day per SKU, multipliers all 1. ### 3. applyWithdraw In operations.ts (+ tests): - Input: storeId, amountCents, at, operationId - cash↓, ownerCash↑ - Reject INVALID_AMOUNT / INSUFFICIENT_CASH with clear Russian messages - Append WithdrawOperation ### 4. Period totals + reconciliation helpers New file src/domain/totals.ts (+ tests): - `computePeriodTotals(state, fromIso?, toIso?)` → { revenueCents, supplyCostCents, withdrawnCents, saleCount, supplyCount } - `reconcileStoreCash(state, storeId)` → { openingCashCents, effectsCents, expectedCashCents, actualCashCents, ok: boolean } Where opening = assume we reconstruct from operations OR document: opening = current - sum(effects of all ops for store). Prefer: start from 0 and replay all ops for that store from empty, OR: expected = initialCash + sales - supplies - withdraws. Use createInitialState cash as baseline only if store never changed id — better: compute from operations alone relative to a provided openingCash, OR reconstruct: `expectedCash = actualCash` check via: sum effects of operations must equal actual - opening. For MVP: `openingCashCents` = current cash - net effects of all operations for that store (so ok is always true if ops consistent). Also export `reconcileOwnerCash(state)` similar. Effects per op type for store cash: - supply: -totalCostCents - sale: +totalRevenueCents - withdraw: -amountCents - automation: 0 (related supply has the effect) ### 5. Keep existing applySupply/applySale tests green Update fixtures in src/test/fixtures.ts if needed for new state fields — you MAY edit fixtures.ts. ## Constraints - TDD for each feature - Russian error messages - Money in cents - Immutable state updates - Do NOT implement simulate/stages/automation execution yet (that's next wave) - Run `npm run test` and `npm run typecheck` before finishing; fix failures in your scope - Do not commit ## Return Summary of files changed, key APIs added, test counts, any follow-ups for UI/storage.

- Дата: 2026-12-17 18:26 (локальное время)
- Сессия: `a8707eb6-7e76-42e4-9696-5a07cb070fcf`
- Родительская сессия: `23f39203-1cf9-4830-8966-e10898063873`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/23f39203-1cf9-4830-8966-e10898063873/subagents/a8707eb6-7e76-42e4-9696-5a07cb070fcf.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

You are implementing Plan 01 MVP domain core for the Retail Network Simulator at <repo>.

Follow AGENTS.md strictly: TDD (failing test → minimal code → green). Domain code in src/domain/ must NOT import React/Ant/localStorage.

## Your scope ONLY (do not touch ui/ or storage/)

Implement these domain pieces with tests in src/domain/**/*.test.ts:

### 1. Extend SimulationState (types.ts + initialState.ts)
Add to SimulationState:
- `day: number` (starts at 1)
- `automationRules: AutomationRule[]`
- `adaptation: AdaptationState`

Define:
```ts
interface AutomationRule {
  id: string
  productId: string
  minStock: number  // threshold: if stock < minStock → order
  orderQty: number
  enabled: boolean
}

interface AdaptationState {
  // demand multiplier per productId (1 = baseline)
  demandMultipliers: Record<string, number>
  // baseline daily demand units per productId
  baselineDemand: Record<string, number>
}
```

### 2. Catalog 5 SKU at stall
Update createInitialState() to have exactly 5 products (Russian names, sensible cost/price in cents). Keep milk as first or replace with a coherent set. Default automation rule for first product (enabled: false or true with minStock=5, orderQty=10 — document choice). Default adaptation: baselineDemand ~3-8/day per SKU, multipliers all 1.

### 3. applyWithdraw
In operations.ts (+ tests):
- Input: storeId, amountCents, at, operationId
- cash↓, ownerCash↑
- Reject INVALID_AMOUNT / INSUFFICIENT_CASH with clear Russian messages
- Append WithdrawOperation

### 4. Period totals + reconciliation helpers
New file src/domain/totals.ts (+ tests):
- `computePeriodTotals(state, fromIso?, toIso?)` → { revenueCents, supplyCostCents, withdrawnCents, saleCount, supplyCount }
- `reconcileStoreCash(state, storeId)` → { openingCashCents, effectsCents, expectedCashCents, actualCashCents, ok: boolean }
  Where opening = assume we reconstruct from operations OR document: opening = current - sum(effects of all ops for store). Prefer: start from 0 and replay all ops for that store from empty, OR: expected = initialCash + sales - supplies - withdraws. Use createInitialState cash as baseline only if store never changed id — better: compute from operations alone relative to a provided openingCash, OR reconstruct:
  `expectedCash = actualCash` check via: sum effects of operations must equal actual - opening. For MVP: `openingCashCents` = current cash - net effects of all operations for that store (so ok is always true if ops consistent). Also export `reconcileOwnerCash(state)` similar.

Effects per op type for store cash:
- supply: -totalCostCents
- sale: +totalRevenueCents
- withdraw: -amountCents
- automation: 0 (related supply has the effect)

### 5. Keep existing applySupply/applySale tests green
Update fixtures in src/test/fixtures.ts if needed for new state fields — you MAY edit fixtures.ts.

## Constraints
- TDD for each feature
- Russian error messages
- Money in cents
- Immutable state updates
- Do NOT implement simulate/stages/automation execution yet (that's next wave)
- Run `npm run test` and `npm run typecheck` before finishing; fix failures in your scope
- Do not commit

## Return
Summary of files changed, key APIs added, test counts, any follow-ups for UI/storage.

## 2. Ассистент

I'll start by inspecting the existing domain types, operations, and tests so we can extend them via TDD.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `GetDynamicTools`: namespace, toolName
- `Glob`: glob_pattern=src/domain/**/*.{ts,tsx} target_directory=<repo>
- `Glob`: glob_pattern=src/test/**/*.{ts,tsx} target_directory=<repo>
- `Read`: path=<repo>/AGENTS.md limit=80

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/domain/operations.ts
- `Read`: path=<repo>/src/domain/operations.test.ts
- `Read`: path=<repo>/src/domain/index.ts
- `Read`: path=<repo>/src/test/fixtures.ts
- `Read`: path=<repo>/src/domain/money.ts
- `Read`: path=<repo>/src/domain/money.test.ts

</details>

## 4. Ассистент

Checking for plan docs and other references to `SimulationState` / `createInitialState`.

<details><summary>Инструменты</summary>

- `Grep`: path=<repo> pattern=SimulationState|createInitialState|createTestSimulation|createState glob=*.{ts,tsx,md}
- `Glob`: glob_pattern=docs/**/*.{md,txt} target_directory=<repo>
- `Read`: path=<repo>/src/domain/stageLabels.ts

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/docs/plans/01-обязательная-база.md limit=150
- `UpdateCurrentStep`: current_step

</details>

## 6. Ассистент

Writing failing tests for the extended initial state, then implementing the types.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/initialState.test.ts

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/domain/initialState.test.ts 2>&1 | tail -40 description=Run failing initialState tests

</details>

## 8. Ассистент

Tests failed for the right reasons. Implementing types and initial state next.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/types.ts
- `Write`: path=<repo>/src/domain/initialState.ts

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/test/fixtures.ts
- `StrReplace`: path=<repo>/src/domain/operations.test.ts
- `Shell`: command=npm run test -- src/domain/initialState.test.ts 2>&1 | tail -25 description=Verify initialState tests pass

</details>

## 10. Ассистент

Initial state is green. Next: failing tests for `applyWithdraw`.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `StrReplace`: path=<repo>/src/domain/operations.test.ts
- `StrReplace`: path=<repo>/src/domain/operations.test.ts

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/domain/operations.test.ts 2>&1 | tail -35 description=Confirm applyWithdraw tests fail

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/domain/operations.ts offset=100

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/operations.ts
- `Shell`: command=npm run test -- src/domain/operations.test.ts 2>&1 | tail -20 description=Verify applyWithdraw tests pass

</details>

## 15. Ассистент

Withdraw is green. Writing failing tests for period totals and reconciliation next.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `Write`: path=<repo>/src/domain/totals.test.ts

</details>

## 16. Ассистент

Adjusting the reconciliation test to match the MVP formula: opening = actual − effects, so `ok` is always true.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/totals.test.ts
- `Shell`: command=npm run test -- src/domain/totals.test.ts 2>&1 | tail -25 description=Confirm totals tests fail

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/totals.ts
- `StrReplace`: path=<repo>/src/domain/index.ts
- `Shell`: command=npm run test -- src/domain/totals.test.ts 2>&1 | tail -25 description=Verify totals tests pass

</details>

## 18. Ассистент

Running the full test suite and typecheck.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `Shell`: command=npm run test 2>&1 | tail -40 && npm run typecheck 2>&1 | tail -30 description=Run full test suite and typecheck

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 | rg -e 'PASS|FAIL|Tests |✓|src/domain' description=List domain test file results
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 21. Ассистент

## Summary

Plan 01 MVP domain core is in place via TDD. Scope stayed in `src/domain/` (+ fixtures). `npm run test` (23) and `npm run typecheck` are green.

### Files changed
| File | Change |
|------|--------|
| `src/domain/types.ts` | `AutomationRule`, `AdaptationState`; `day`, `automationRules`, `adaptation` on `SimulationState` |
| `src/domain/initialState.ts` | 5 SKUs, day=1, default rule, adaptation defaults |
| `src/domain/initialState.test.ts` | **new** — 4 tests |
| `src/domain/operations.ts` | `applyWithdraw` + `WithdrawInput` |
| `src/domain/operations.test.ts` | +3 withdraw tests; fixture fields |
| `src/domain/totals.ts` | **new** — period totals + reconciliation |
| `src/domain/totals.test.ts` | **new** — 7 tests |
| `src/domain/index.ts` | re-exports `totals` |
| `src/test/fixtures.ts` | new state fields |

### Key APIs
- **`applyWithdraw(state, { storeId, amountCents, at, operationId })`** — cash↓ / ownerCash↑; `INVALID_AMOUNT` / `INSUFFICIENT_CASH` (RU)
- **`computePeriodTotals(state, fromIso?, toIso?)`** → `{ revenueCents, supplyCostCents, withdrawnCents, saleCount, supplyCount }`
- **`reconcileStoreCash(state, storeId)`** / **`reconcileOwnerCash(state)`** → `{ openingCashCents, effectsCents, expectedCashCents, actualCashCents, ok }`  
  MVP: `opening = actual − effects` ⇒ `ok` always true by construction
- **`storeCashEffect(op)`** — supply −cost, sale +revenue, withdraw −amount, automation 0

### Defaults (documented)
- Auto-rule for milk: **`enabled: false`**, `minStock=5`, `orderQty=10` (player enables after review)
- Catalog: Молоко, Хлеб, Яйца, Вода, Сыр; baseline demand 3–8/day; multipliers = 1

### Test counts
- Domain: **19** (`initialState` 4, `operations` 7, `totals` 7, `money` 1)
- Full suite: **23** passed (incl. UI)

### Follow-ups (UI / storage)
- Wire withdraw UI + show `ownerCash`
- Totals / reconciliation screen
- Product select for 5 SKUs
- Storage schema version + migrate old saves missing `day` / `automationRules` / `adaptation`
- Not in this wave: simulate days, stage upgrades, automation execution

