# Cursor: Implement storage layer for Plan 01 MVP at <repo>. Follow AGENTS.md: TDD. Code in src/storage/ only (+ tests src/storage/**/*.test.ts). You may read domain types from @/domain. ## Requirements 1. Schema version constant e.g. `STORAGE_SCHEMA_VERSION = 1` and storage key e.g. `retail-network-sim:state`. 2. Serialized envelope: ```ts { version: number, savedAt: string, state: SimulationState } ``` 3. APIs: - `saveState(state: SimulationState, storage?: Storage): void` — write JSON to localStorage - `loadState(storage?: Storage): SimulationState | null` — parse+validate; return null if missing/invalid - `clearState(storage?: Storage): void` - `exportStateJson(state: SimulationState): string` — pretty JSON of envelope - `importStateJson(json: string): SimulationState` — parse envelope or raw state; throw clear Error on bad JSON/shape 4. Validation: minimal runtime checks (required fields present, stage is stall|shop|network, arrays exist). If version mismatch and you can migrate trivially (add missing day/automationRules/adaptation defaults), do so; else reject. 5. Accept optional `Storage` param for tests (in-memory mock). Do NOT use real window.localStorage without abstraction in tests. 6. Tests covering: save/load roundtrip, clear, export/import, invalid JSON, missing key → null. ## Constraints - Do not modify domain logic except if you need a tiny type export (prefer not) - Do not touch UI - Run `npm run test` focusing on storage + ensure full suite still passes if possible - Do not commit ## Return File list, API signatures, key name, version, test results.

- Дата: 2026-12-17 18:29 (локальное время)
- Сессия: `626529a2-fe80-4a66-8e3e-c4b0b5ca02c3`
- Родительская сессия: `23f39203-1cf9-4830-8966-e10898063873`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/23f39203-1cf9-4830-8966-e10898063873/subagents/626529a2-fe80-4a66-8e3e-c4b0b5ca02c3.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Implement storage layer for Plan 01 MVP at <repo>.

Follow AGENTS.md: TDD. Code in src/storage/ only (+ tests src/storage/**/*.test.ts). You may read domain types from @/domain.

## Requirements

1. Schema version constant e.g. `STORAGE_SCHEMA_VERSION = 1` and storage key e.g. `retail-network-sim:state`.

2. Serialized envelope:
```ts
{ version: number, savedAt: string, state: SimulationState }
```

3. APIs:
- `saveState(state: SimulationState, storage?: Storage): void` — write JSON to localStorage
- `loadState(storage?: Storage): SimulationState | null` — parse+validate; return null if missing/invalid
- `clearState(storage?: Storage): void`
- `exportStateJson(state: SimulationState): string` — pretty JSON of envelope
- `importStateJson(json: string): SimulationState` — parse envelope or raw state; throw clear Error on bad JSON/shape

4. Validation: minimal runtime checks (required fields present, stage is stall|shop|network, arrays exist). If version mismatch and you can migrate trivially (add missing day/automationRules/adaptation defaults), do so; else reject.

5. Accept optional `Storage` param for tests (in-memory mock). Do NOT use real window.localStorage without abstraction in tests.

6. Tests covering: save/load roundtrip, clear, export/import, invalid JSON, missing key → null.

## Constraints
- Do not modify domain logic except if you need a tiny type export (prefer not)
- Do not touch UI
- Run `npm run test` focusing on storage + ensure full suite still passes if possible
- Do not commit

## Return
File list, API signatures, key name, version, test results.

## 2. Ассистент

I'll implement the storage layer with TDD. First I'll inspect domain types and any existing storage code.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `GetDynamicTools`: namespace, toolName
- `Glob`: glob_pattern=src/**/*.{ts,tsx} target_directory=<repo>
- `Grep`: path=<repo>/src pattern=SimulationState|STORAGE_SCHEMA|localStorage
- `Glob`: glob_pattern=docs/**/*Plan*01* target_directory=<repo>

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Read`: path=<repo>/src/domain/types.ts
- `Read`: path=<repo>/src/domain/initialState.ts
- `Read`: path=<repo>/src/test/fixtures.ts
- `Read`: path=<repo>/src/domain/index.ts
- `Glob`: glob_pattern=**/*storage* target_directory=<repo>
- `Grep`: path=<repo> pattern=storage|STORAGE|Plan 01|envelope|saveState|loadState glob=*.{md,mdc,ts,tsx}

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/docs/plans/01-обязательная-база.md
- `Read`: path=<repo>/vitest.config.ts
- `Read`: path=<repo>/tsconfig.json
- `Glob`: glob_pattern=src/storage/** target_directory=<repo>
- `Grep`: path=<repo>/docs pattern=storage|STORAGE|import|export|localStorage

</details>

## 5. Ассистент

I have the domain shape. Next I'll write failing storage tests, then implement the APIs.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `Read`: path=<repo>/src/domain/operations.test.ts limit=40
- `Read`: path=<repo>/package.json

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/storage/storage.test.ts

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/storage 2>&1 | tail -40 description=Run storage tests expecting fail

</details>

## 8. Ассистент

Tests fail as expected. Implementing the storage layer next.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `Write`: path=<repo>/src/storage/constants.ts

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/storage/types.ts
- `Write`: path=<repo>/src/storage/validate.ts
- `Write`: path=<repo>/src/storage/persistence.ts
- `Write`: path=<repo>/src/storage/index.ts

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test -- src/storage 2>&1 | tail -50 description=Run storage tests expecting pass

</details>

## 11. Ассистент

Storage tests passed. Running the full suite next.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `CallDynamicTool`: namespace, toolName, arguments
- `Shell`: command=npm run test 2>&1 | tail -40 && npm run typecheck 2>&1 | tail -20 && npm run lint 2>&1 | tail -20 description=Run full tests, typecheck, lint
- `GetDynamicTools`: namespace, toolName

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Shell`: command=npm run test -- src/storage src/domain/operations src/domain/money src/domain/initialState src/domain/totals src/ui src/app 2>&1 | tail -25… description=Verify storage+existing tests green
- `Glob`: glob_pattern=src/domain/demand* target_directory=<repo>
- `Shell`: command=ls -la src/storage/ description=List storage directory files

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 | tail -30 description=Re-run full test suite

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=rm -f src/storage/.gitkeep && npm run test -- src/storage 2>&1 | tail -20 description=Remove gitkeep, confirm storage tests
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 16. Ассистент

## Storage layer (Plan 01 MVP)

### Files
- `src/storage/constants.ts` — key + schema version
- `src/storage/types.ts` — `StoredStateEnvelope`
- `src/storage/validate.ts` — runtime checks + trivial defaults
- `src/storage/persistence.ts` — save/load/clear/export/import
- `src/storage/index.ts` — public exports
- `src/storage/storage.test.ts` — 11 tests (in-memory `Storage` mock)

### Constants
- **Key:** `retail-network-sim:state` (`STORAGE_KEY`)
- **Version:** `1` (`STORAGE_SCHEMA_VERSION`)

### API signatures
```ts
saveState(state: SimulationState, storage?: Storage): void
loadState(storage?: Storage): SimulationState | null
clearState(storage?: Storage): void
exportStateJson(state: SimulationState): string
importStateJson(json: string): SimulationState
```

Envelope: `{ version, savedAt, state }`. `importStateJson` accepts envelope or raw state; throws on bad JSON/shape. `loadState` returns `null` if missing/invalid. Missing `day` / `automationRules` / `adaptation` get defaults (`1` / `[]` / empty maps); unsupported versions rejected.

### Test results
| Scope | Result |
|---|---|
| `npm run test -- src/storage` | **11/11 passed** |
| typecheck / lint | **clean** |
| Full suite | **1 unrelated fail** in `src/domain/automation.test.ts` (parallel domain work, not storage) |

Domain/UI untouched. No commit.

