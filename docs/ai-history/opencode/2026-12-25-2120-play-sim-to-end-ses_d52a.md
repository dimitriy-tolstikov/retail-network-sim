# OpenCode: Play sim to end

- Дата: 2026-12-25 21:20 (локальное время)
- Сессия: `ses_d52a42cb7ffefwF5ONFYAMTiC2`
- Родительская сессия: `ses_d52ad1401ffdhzlhEHQO1sQXfP`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
You are in <repo>.

Goal: play the retail simulator to the end using the CLI harness (no UI). Report all problems/bugs/balance issues you encounter.

## How to run
Use this exact command pattern (state file is your own):
`npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json <command> ...`

Commands:
- `reset --seed 42` (start fresh)
- `status` (current state)
- `placements` (valid greenfield cells and competitors; use before upgrade/open-store)
- `order --store <id> --product <id> --qty <n>`
- `simulate --days <n>`
- `withdraw --store <id> --amount <rubles>`
- `buy-register [--store <id>]`
- `upgrade --x <x> --y <y> --mode greenfield` (stall->shop). For shop->network also add `--network-x <x> --network-y <y> --network-mode greenfield` (or acquire with --network-competitor <id>)
- `open-store --x <x> --y <y> --mode greenfield [--name <name>]` (only at network stage)
- `acquire --competitor <id>` (shop/network)
- `set-price --product <id> --price <rubles>`
- `enable-rule --rule <id>` / `disable-rule --rule <id>` / `set-rule --rule <id> --min-stock <n> --order-qty <n> --enabled true`
- `reset-adaptation`
- `history --limit 30`

## What "end" means
Stages are stall -> shop -> network. Network is max stage. Try to reach network stage. If it's not realistic, get as far as you can, explain why, and still exercise network mechanics if possible by using a prepared state (you may craft a state JSON file and import via node/tsx script if needed) - but clearly label what was legit play vs. assisted.

## How to play (be strategic)
- Start by ordering goods, simulate days, keep stock available.
- Watch cash, rent, stock, pending orders.
- You can place orders (they arrive next day by default). Simulate advances the day.
- To upgrade to shop you need 1,000,000 ₽ company cash and to pick a placement. Use `placements` to choose a valid cell.
- After shop, there are more products, rent is higher.
- Try automation rules.
- Try withdrawing.
- Try buying cash register after shop.
- Try acquiring competitor / opening store at network.
- Note any confusing mechanics, errors, dead ends, balance problems, bugs.

## Output required
Return a structured report with:
1. What you did (timeline/key decisions)
2. How far you got (stage/day/cash)
3. Problems/bugs found (with reproduction steps / commands)
4. Balance/UX observations
5. Whether the CLI harness was sufficient / what was missing

Be concrete. Include actual command examples for any bug. Keep it factual.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=ls -la scripts/sim-cli.ts [completed]
- `shell`: command=mkdir -p /tmp/opencode/sim-playthrough && echo ready [completed]
- `shell`: command=sed -n '1,160p' scripts/sim-cli.ts [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '160,320p' scripts/sim-cli.ts [completed]
- `shell`: command=cd <repo> && sed -n '320,520p' scripts/sim-cli.ts [completed]
- `shell`: command=cd <repo> && grep -n "evaluateStageProgress\|STALL_TO_SHOP\|SHOP_TO_NETWORK\|getStorePlacementCostCe… [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '520,620p' scripts/sim-cli.ts [completed]
- `shell`: command=cd <repo> && grep -n "evaluateStageProgress\|STALL_TO_SHOP_REQUIREMENTS\|SHOP_TO_NETWORK\|STALL_TO_S… [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && grep -rn "evaluateStageProgress" src/domain | head -10 [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '1,220p' src/domain/stages.ts [completed]
- `shell`: command=cd <repo> && grep -rn "createInitialState" src/domain | head -10 [completed]

</details>

## 7. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '1,220p' src/domain/initialState.ts [completed]
- `shell`: command=cd <repo> && sed -n '1,160p' src/domain/economy.ts [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json reset… [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && S="npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json" &… [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json histo… [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && grep -n "AutomationRule" src/domain/types.ts | head -10 [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '90,130p' src/domain/types.ts [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && node - <<'NODE' const fs=require('fs'); const p='/tmp/opencode/sim-playthrough/state.js… [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json histo… [completed]

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && grep -rn "applyAutomation\|automationRules" src/domain | head -20 [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '1,180p' src/domain/automation.ts [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '1,220p' src/domain/automationUnlocks.ts [completed]

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && sed -n '1,260p' src/domain/automationUnlockCatalog.ts [completed]

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && cat > /tmp/opencode/sim-playthrough/fix.mjs << 'EOF' import fs from 'fs'; const p='/tmp… [completed]

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && S="npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json" &… [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && node - <<'NODE' const fs=require('fs'); const p='/tmp/opencode/sim-playthrough/state.js… [completed]

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json histo… [completed]

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json place… [completed]

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && S="npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json" &… [completed]

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json simul… [completed]

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && cat > /tmp/opencode/sim-playthrough/make-assisted.mjs << 'EOF' import fs from 'fs'; con… [completed]

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json pl… [completed]

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json up… [completed]

</details>

## 35. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json bu… [completed]

</details>

## 36. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && S="npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json… [completed]

</details>

## 37. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json si… [completed]

</details>

## 38. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json hi… [completed]

</details>

## 39. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json wi… [completed]

</details>

## 40. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json pl… [completed]

</details>

## 41. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && node - <<'NODE' const fs=require('fs'); const p='/tmp/opencode/sim-playthrough/assisted… [completed]

</details>

## 42. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json up… [completed]

</details>

## 43. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json pl… [completed]

</details>

## 44. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json op… [completed]

</details>

## 45. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json pl… [completed]

</details>

## 46. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json ac… [completed]

</details>

## 47. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json op… [completed]

</details>

## 48. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && S="npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json… [completed]

</details>

## 49. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && S="npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json… [completed]

</details>

## 50. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json bu… [completed]

</details>

## 51. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json st… [completed]

</details>

## 52. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json re… [completed]

</details>

## 53. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=cd <repo> && npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json si… [completed]

</details>

## 54. Ассистент

## Scope / method (CLI-only playthrough)

- Harness: `npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/state.json <cmd>`
- Fresh legit run: `reset --seed 42` (state: `/tmp/opencode/sim-playthrough/state.json`)
- Assisted run (only to exercise shop/network mechanics after stall balance blocked progress): copied state to `/tmp/opencode/sim-playthrough/assisted.json` and patched cash/stock via node script (clearly labeled below). No UI used.

## 1) What I did (timeline / key decisions)

**Legit run (seed 42, stall)**
1. `reset --seed 42` -> day 1, stall, cash 100,000 ₽, store-1 at (19,6), 5 products, 1 disabled auto-rule (milk).
2. Ordered initial stock (day 1, arrive day 2): milk 18, bread 20, eggs 12, water 18, cheese 10 (total 5,680 ₽). Cash deducted immediately.
3. `simulate --days 1` -> day 2, rent+storage charged (800+150), no sales (stock not delivered yet); orders still pending "arrivesDay=2".
4. `simulate --days 1` -> day 3, supplies delivered, sales happened (26 units, revenue 2,730.54 ₽), cash 95,150.54 ₽.
5. Tried to enable automation by patching state JSON to add 5 rules (milk/bread/eggs/water/cheese, enabled). *Tooling workaround (see problems): CLI cannot add rules / buy unlocks.*
6. `simulate --days 10` -> day 13, cash fell to 91,383.52 ₽, stock 0, no sales from day 8-12. Automation never placed orders.
7. Diagnosed: automation requires `onec-core` unlock (`planAutomationOrders` returns empty without it). Manually patched state to "buy" `onec-core` (25,000 ₽ deducted) and trimmed to 3 rules (slot limit). *Assisted state patch for unlock purchase (CLI gap).*
8. Manually reordered all 5 products; patched in `mem-rules-5` unlock (+2 rules) so all 5 covered. *Assisted unlock/rule patch.*
9. `simulate --days 2` -> automation worked (auto orders placed); but double-ordered vs my manual pending orders => stock 109, over warehouse cap 80 (3x storage fee observed).
10. `simulate --days 30` (to day 50) then price tuning (lowered to 90/40/105/30/320 to match competitors) then `simulate --days 50` (to day 100). Cash ended 32,620.83 ₽ (down), still stall. Could not approach 1,000,000 ₽.

**Assisted run (to exercise shop/network)**
11. Created `/tmp/opencode/sim-playthrough/assisted.json` from legit state, set company cash to 2,000,000 ₽, added stock, cleared pending orders (manual JSON patch).
12. `placements` -> only 2 valid greenfield cells total: (14,9), (11,10). Upgraded: `upgrade --x 14 --y 9 --mode greenfield` -> shop, cash 950,000 ₽ (1,050,000 deducted = 1M upgrade + 50k greenfield).
13. `buy-register --store store-1` (200k), ordered 5 new shop products, `simulate --days 2` (sales jumped to 17,401.56 ₽/136 units on day 101; rent became 8,000 ₽/day), `withdraw --store store-1 --amount 50000` (owner cash 50k).
14. Patched cash to 200M (assisted) to pass 100M network requirement. `upgrade --x 14 --y 9 --mode greenfield --network-x 11 --network-y 7 --network-mode acquire --network-competitor rival-1` -> network (MAX), 2 stores, 20 products.
15. `open-store --x 11 --y 10 --mode greenfield --name "Магазин №3"` -> 3rd store (400k deducted). `acquire --competitor rival-4 --name "Магазин №4"` -> 4th store (600k deducted). `placements` now 0 greenfield cells.
16. Ordered stock for store-2, simulated 2 days: store-1 auto-restocked/sold; store-2 sold delivered stock but got no automation reorder (single-scope rules); stores 3/4 empty; rent charged per store (network rent pressure visible).
17. Edge checks: `buy-register --store store-2` (worked, registers=3), `reset-adaptation` (command accepted), `simulate --days 0` rejected, invalid withdraw/order/upgrade/open-store returned clear DOMAIN_ERRORs.

## 2) How far I got

- **Legit play:** reached **day 100, stage stall** (not upgraded). Cash peaked/hovered ~45k then fell to **32,620.83 ₽** after price changes; owner 0 ₽; 1 store; 5 automation rules active (after assisted unlock patch). Did **not** reach shop/network by legit economy.
- **Assisted play:** reached **network (MAX)** on day 102+. End snapshot (assisted state): day 104, network MAX, company cash ~98,135,643.62 ₽, owner 50,000 ₽, 4 stores, 3 cash registers, 20-product catalog. Network/store-open/acquire/withdraw/register/price/automation/reset-adaptation exercised.

## 3) Problems / bugs found (with repro)

1. **Automation silently no-ops without `onec-core` unlock (high impact, confusing).**
   - Repro: `reset --seed 42`; patch state to add enabled rule (or enable existing) but no `automationUnlocks`; `order ...` for stock; `simulate --days 10`.
   - Observed: no auto orders, stock hits 0, only rent/storage charged (history shows no order/automation restock). 
   - Cause confirmed in code: `src/domain/automation.ts` `planAutomationOrders` returns `[]` when `!hasAutomationUnlock(state, 'onec-core')`.
   - Expected: CLI/UI-visible warning or rule should not appear active without unlock; at minimum CLI should expose unlock status.

2. **CLI missing automation-unlock/rule management commands (harness gap).**
   - No command to buy/list automation unlocks (`onec-core`, slot unlocks etc.). No command to add a rule (only enable/disable/set existing rule id).
   - Impact: cannot use automation through CLI alone; I had to patch JSON manually.

3. **Automation double-orders when pending manual orders exist (overstock/cost).**
   - Repro: have enabled automation (with onec-core) and also place manual orders for same product before simulate; `simulate --days 2`.
   - Observed: automation placed duplicate orders on day tick (history shows manual order + automation order for same products) -> supplies doubled (e.g. milk 32 arrived), total stock 109 > stall cap 80; storage fee became 450 ₽ (overcapacity x3) instead of 150 ₽.
   - Note: "consider pending" is an unlock-gated feature, but default behavior is risky/costly.

4. **Automation ignores warehouse capacity.**
   - Observed: stock reached 109/80 at stall; no cap enforcement/throttling by automation.

5. **Stall->shop economy appears unrealistic/barely playable (balance).**
   - Repro (legit): seed 42, buy ~78 units, simulate with periodic restock/automation. Net ~+100-300 ₽/day at best; after competitive price cut net went negative (45,038 ₽ day 50 -> 32,620 ₽ day 100). Target is 1,000,000 ₽.
   - Contributing factors seen: rent+storage 950 ₽/day, 1 register demand cap, competitors undercut prices (e.g. water competitors 24-28 ₽ vs our 40 ₽; our costs rise over time), 1-day order lead causes stockouts.
   - Result: reaching shop legitimately would take an impractical number of days.

6. **Shop->network requirement is extreme (balance).**
   - `upgrade` to network requires 100,000,000 ₽ company cash (`NETWORK_UPGRADE_COST_CENTS = 10,000,000,000` cents). Not reachable in a normal playthrough.

7. **Map has very few greenfield cells (placement/balance).**
   - Seed 42, 24x16 map: `placements` reported only 2 valid greenfield cells total ((14,9),(11,10)); after shop took one, only 1 remained for network. After opening on it, 0 greenfield cells left (forces acquisitions). Makes expansion choices nearly nonexistent.

8. **Multi-store network operations are under-supported (automation + economics).**
   - Automation is single-scope by default; `storesForAutomation` uses first store unless `scope-per-store` unlock. After opening/acquiring stores 2-4, only store-1 got auto orders; stores 2-4 stayed empty but still incurred rent (8,000 ₽/day each at network/shop rent tier) and produced no sales.
   - CLI has no way to buy scope-per-store/unlocks or create per-store rules.

9. **CLI crashes on broken pipe (minor).**
   - Repro: `npx --yes tsx scripts/sim-cli.ts --state /tmp/opencode/sim-playthrough/assisted.json status | head -12`
   - Observed: `Error: write EPIPE` unhandled (Node v24), exit code 1.

10. **Upgrade CLI argument confusion (minor UX).**
    - For shop->network, domain uses `--network-x/y/mode/competitor` for the new store; but CLI always requires/parses base `--x --y --mode` too. Easy to misuse.

11. **Simulation/order timing semantics unclear (minor UX/clarity).**
    - Order placed day 1 with `arriveDay=2`; after `simulate --days 1` (state became day 2) order was still pending. Delivered on next simulate. This is workable but confusing; "arrivesDay" vs when it's actually applied is not obvious.

12. **History output loses automation detail (minor).**
    - History prints `[automation] store=store-1` with no product/qty/description, though order rows exist separately. Harder to audit.

## 4) Balance / UX observations

- Positive: domain errors are clear (`DOMAIN_ERROR CODE: message`), money/stock values are readable, `placements` shows competitors/prices/valid cells, import/export/reset commands exist, withdraw/register/price/upgrade/open-store/acquire work.
- The stall economy teaches basics but the 1M upgrade target feels disconnected from observed cashflow. Price competition matters (competitors visible in placements), but tuning is guesswork without demand/elasticity feedback.
- New network stores are a liability without stocking/automation; rent scaling (per store) is steep.
- The "2 valid greenfield cells total" map outcome makes city placement feel constrained/random rather than strategic.
- npm config warnings (`store-dir`, `cache-dir`) noise every command (environmental, but hides signal).

## 5) CLI harness sufficiency / missing

**Sufficient for:** reset/status/placements, ordering, simulating days, withdraw, buy-register, set-price, enable/disable/set existing rules, reset-adaptation, export/import, history, upgrade/open-store/acquire.

**Missing / limiting:**
- Buy/list automation unlocks (critical; automation depends on unlocks).
- Add/remove automation rules (can only mutate existing by id).
- A way to inspect unlocks/budget/warehouse capacity/utilization explicitly.
- A way to see per-store revenue/rent breakdown and why demand changed (price sensitivity/competition effect).
- Dry-run/preview for automation and for placement/acquisition costs.
- Less noisy output mode (`--quiet`/`--json`) and EPIPE-safe printing (for piping).
- Optional command to advance-until-condition (e.g. until cash >= target / until order arrives) would reduce manual loop.

**Bottom line:** core sim is playable through CLI for basic stall operations, but "play to the end" is blocked by balance (1M/100M targets) and by CLI gaps around automation unlocks/rules; network mechanics themselves work when state is assisted.

