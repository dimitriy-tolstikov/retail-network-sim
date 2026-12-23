# OpenCode: Разбить AutomationScreen

- Дата: 2026-12-23 18:23 (локальное время)
- Сессия: `ses_d5c8025bfffeTQTv6nDGj83lrA`
- Родительская сессия: `ses_d5cb863c4ffegmSWwrVIK08cae`
- Источник: `~/.local/share/opencode/opencode.db`

> Текст пользователя и ответы ассистента приведены; вызовы инструментов
> сокращены. Reasoning модели и результаты инструментов не включены.

## 1. Пользователь

You are a subagent spawned by another session.
Ты работаешь в репозитории <repo> (TypeScript strict, React 19, Vite, Ant Design, Vitest). Прочитай AGENTS.md и docs/plans/03-backlog-после-аудита.md (P3 «Разрезать крупные файлы», AutomationScreen).

Это ПАРАЛЛЕЛЬНАЯ ВОЛНА: другие агенты одновременно правят другие файлы.

ЖЁСТКИЕ ОГРАНИЧЕНИЯ
- Твоя зона: src/ui/screens/AutomationScreen.tsx, src/ui/screens/AutomationScreen.test.tsx и НОВЫЕ файлы в src/ui/screens/automation/.
- НЕ трогай AutomationUpgradeTree.tsx, automationUpgradeGraphLayout.ts, domain, другие экраны, package.json.
- НЕ запускай git, `npm run check`, `npm run build`, `npm install`.
- Точечный тест: `npx vitest run src/ui/screens/AutomationScreen.test.tsx`.
- Если нужен файл вне зоны — опиши в отчёте.

ЗАДАЧА
Разбей 683-строчный AutomationScreen.tsx на небольшие модули по ответственности (вкладка дерева, вкладка правил, форма правила, список правил, журнал/превью и т.п.). Публичный API сохрани: AutomationScreen.tsx остаётся barrel-файлом с тем же экспортом экрана. Поведение и aria-label не меняй, все существующие тесты должны пройти без изменения ожиданий. Не добавляй фич.

ПРОВЕРКА
npx prettier --write по своим файлам; npx vitest run src/ui/screens/AutomationScreen.test.tsx. Полный check сделает оркестратор.

ОТЧЁТ: структура модулей, строки до/после, тест и результат, предложенное сообщение коммита.

## 2. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/screens/AutomationScreen.tsx [completed]
- `read`: path=<repo>/docs/plans/03-backlog-после-аудита.md [completed]

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/screens/AutomationScreen.test.tsx [completed]
- `read`: path=<repo>/src/ui/screens [completed]

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/screens/types.ts [completed]
- `read`: path=<repo>/src/ui [completed]

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components [completed]

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/src/ui/components/automationGraph [completed]

</details>

## 7. Ассистент

I have the full picture. Now I'll split the screen into modules under `src/ui/screens/automation/`, keeping the existing file as a barrel.

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/ruleForm.ts [completed]

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/useAutomationRuleForm.ts [completed]

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationRuleList.tsx [completed]

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationOrderFields.tsx [completed]

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationStockHint.tsx [completed]

</details>

## 12. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationRuleSummary.tsx [completed]

</details>

## 13. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationRuleForm.tsx [completed]

</details>

## 14. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationPreview.tsx [completed]

</details>

## 15. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationJournal.tsx [completed]

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationRulesPanel.tsx [completed]

</details>

## 17. Ассистент

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/automation/AutomationScreenView.tsx [completed]

</details>

## 18. Ассистент

Now replace the original 683-line file with the barrel:

<details><summary>Инструменты</summary>

- `write`: path=<repo>/src/ui/screens/AutomationScreen.tsx [completed]

</details>

## 19. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/screens/AutomationScreen.tsx "src/ui/screens/automation/*.{ts,tsx}" workdir=<repo> [completed]

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/screens/AutomationScreen.test.tsx workdir=<repo> [completed]

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `grep`: path=<repo>/src pattern=AutomationScreen [completed]

</details>

## 22. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=wc -l src/ui/screens/AutomationScreen.tsx src/ui/screens/automation/*.ts src/ui/screens/automation/*.tsx workdir=<repo> [completed]

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/package.json [completed]

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `glob`: pattern=tsconfig*.json [completed]

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `read`: path=<repo>/tsconfig.app.json [completed]

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx tsc -p tsconfig.app.json --noEmit --pretty false workdir=<repo> [completed]

</details>

## 27. Ассистент

The typecheck caught one issue in my code (`AutomationRulesPanel` shouldn't require the full `ScreenProps`). The other errors are in files outside my zone, being edited by other agents. Fixing mine:

<details><summary>Инструменты</summary>

- `edit`: path=<repo>/src/ui/screens/automation/AutomationRulesPanel.tsx [completed]

</details>

## 28. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx tsc -p tsconfig.app.json --noEmit --pretty false workdir=<repo> [completed]

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx prettier --write src/ui/screens/automation/AutomationRulesPanel.tsx workdir=<repo> [completed]

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=npx vitest run src/ui/screens/AutomationScreen.test.tsx workdir=<repo> [completed]

</details>

## 31. Ассистент

<details><summary>Инструменты</summary>

- `shell`: command=wc -l src/ui/screens/AutomationScreen.tsx src/ui/screens/automation/* workdir=<repo> [completed]

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `glob`: pattern=.cursor/rules/* [completed]

</details>

## 33. Ассистент

## Отчёт

### Структура модулей

`src/ui/screens/AutomationScreen.tsx` (barrel) → `src/ui/screens/automation/`:

| Файл | Ответственность | Строк |
| --- | --- | --- |
| `src/ui/screens/AutomationScreen.tsx` | barrel: `export { AutomationScreen }` | 1 |
| `automation/AutomationScreenView.tsx` | экран-оболочка, вкладки «Дерево улучшений» / «Правила автоматики» | 42 |
| `automation/AutomationRulesPanel.tsx` | вкладка правил: собирает карточки, владеет контроллером формы | 31 |
| `automation/useAutomationRuleForm.ts` | состояние формы правила, выбранное правило, сохранение/прогон/превью/удаление, опции селектов | 238 |
| `automation/ruleForm.ts` | чистые хелперы: `blankRuleForm`, `pickInitialRuleId`, тип черновика | 34 |
| `automation/AutomationRuleList.tsx` | карточка-таблица «Все правила автозаказа» | 117 |
| `automation/AutomationRuleForm.tsx` | карточка редактора правила (охват, товар, режим, действия) | 116 |
| `automation/AutomationOrderFields.tsx` | поля параметров заказа по режиму + «учитывать товар в пути» | 134 |
| `automation/AutomationStockHint.tsx` | подсказка об остатках по магазинам с пометкой «ниже порога» | 39 |
| `automation/AutomationRuleSummary.tsx` | карточка «Как сработает это правило» | 30 |
| `automation/AutomationPreview.tsx` | «Пробный прогон» и таблица плана заказов | 51 |
| `automation/AutomationJournal.tsx` | журнал срабатываний автоматизации | 54 |

### Строки до/после

- До: `AutomationScreen.tsx` — **683** строки одним файлом.
- После: barrel — **1** строка; реализация разложена по **11** модулям в `automation/` (крупнейший — хук формы, 238 строк; компоненты 30–134 строки). Суммарный объём с теми же отступами/переносами — 887 строк (+204 за счёт импортов и интерфейсов props).

### Поведение

- Публичный API сохранён: `SimulatorShell` по-прежнему импортирует `AutomationScreen` из `@/ui/screens/AutomationScreen`.
- JSX, тексты, `aria-label`, порядок элементов и логика перенесены без изменений; фич не добавлено.
- `AutomationScreen.test.tsx` не изменялся.

### Проверки

- `npx prettier --write` по всем затронутым файлам — пройден.
- `npx vitest run src/ui/screens/AutomationScreen.test.tsx` — **3 теста, 1 файл, все прошли** (предупреждения jsdom «Could not parse CSS stylesheet» были и раньше, к изменениям не относятся).
- Дополнительно `npx tsc -p tsconfig.app.json --noEmit`: в моих модулях ошибок нет. Оставшиеся ошибки — в `src/domain/orders.ts` (`totalCostCents`, `dutyCents` у `Operation`), это файл вне моей зоны, вероятно от параллельной волны.

### Предлагаемое сообщение коммита

```
refactor(automation): разбить AutomationScreen на модули
```

