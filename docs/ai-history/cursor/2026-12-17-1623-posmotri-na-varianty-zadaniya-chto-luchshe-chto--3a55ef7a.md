# Cursor: Посмотри на варианты задания, что лучше, что хуже, как выбрать

- Дата: 2026-12-17 16:23 (локальное время)
- Сессия: `3a55ef7a-93f4-4fe2-afbc-ef1ea7eaed78`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/3a55ef7a-93f4-4fe2-afbc-ef1ea7eaed78/3a55ef7a-93f4-4fe2-afbc-ef1ea7eaed78.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

Посмотри на варианты задания, что лучше, что хуже, как выбрать

## 2. Ассистент

Сначала найду варианты задания в проекте и связанные материалы, чтобы сравнить их по сути.

<details><summary>Инструменты</summary>

- `GetDynamicTools`: namespace, toolName
- `Glob`: glob_pattern=**/*.{md,txt,pdf,docx}
- `Shell`: command=ls -la && find . -maxdepth 3 -type f \( -name "*.md" -o -name "*task*" -o -name "*вариант*" -o -name "*assign*" \) 2>/dev/null | head -50 description=List project root and task files

</details>

## 3. Ассистент

Читаю все варианты и вводный файл.

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/СНАЧАЛА_ПРОЧИТАЙТЕ.md
- `Read`: path=<repo>/01_ЛИЧНЫЙ_КАЛЕНДАРЬ.md
- `Read`: path=<repo>/02_ФАБРИКА_ОПРОСНИКОВ.md
- `Read`: path=<repo>/03_ЖИВОЙ_СОБЕСЕДНИК.md
- `Read`: path=<repo>/04_ПЕРЕВОДЧИК_ЖИВОТНЫХ.md
- `Read`: path=<repo>/05_ОТ_ЛАРЬКА_ДО_СЕТИ.md

</details>

## 4. Ассистент

Часть файлов не открылась из‑за имён — читаю их через shell.

<details><summary>Инструменты</summary>

- `Shell`: command=for f in *.md; do echo "===== $f ====="; cat "$f"; echo; done description=Read all markdown assignment files

</details>

## 5. Ассистент

Коротко: **лучше всего выбирать по тому, что сильнее покажет вас**, а не по «красоте идеи». У всех заданий одна рамка: прототип, адаптация с объяснением, UI-состояния, README и история работы с AI.

## Сводка

| # | Задание | Сильная сторона | Главный риск | Относительная сложность |
|---|---|---|---|---|
| 1 | Календарь и новости | UI + персонализация | Выглядит как набор виджетов | Средняя |
| 2 | Фабрика опросников | Продукт + AI + источники | Легко расползтись по объёму | Высокая |
| 3 | Живой собеседник | AI-персонаж и память | Может выглядеть как «чат с промптом» | Средняя–высокая |
| 4 | Переводчик животных | Логика, источники, проверяемость | Менее «вау», много ручной базы | Средняя |
| 5 | От ларька до сети | Доменная логика и учёт | Много сущностей, UI-игры | Высокая |

## Что лучше / что хуже

**Лучшие «балансные» варианты**
- **04 Переводчик животных** — самый чистый match к тому, что они прямо просят: данные, проверка, объяснение решения, адаптация с весами и сбросом. Меньше внешних API, проще довести до стабильного демо.
- **01 Календарь** — хороший выбор, если сильны во фронте и хотите быстро собрать цельный интерфейс. Адаптация новостей понятна проверяющему.

**Сильные, но опасные по объёму**
- **02 Фабрика опросников** — выглядит «продуктово» и хорошо показывает AI, но там сразу редактор, плеер, медиа, 5 квизов, источники, статусы публикации. Легко сдать недоделанное.
- **05 Ларёк** — отлично показывает инженерию (остатки, деньги, сверка, автоматизация). Минус: много логики и экранов; AI здесь скорее второстепенен.

**Самый скользкий**
- **03 Собеседник** — эффектно на демо, но сложнее доказать «работу с данными и проверку». Если не разделить чётко: характер / настроение / память / новости / адаптация, рискуете получить оценку «красивый чат».

## Как выбрать

1. **Если мало времени / нужна надёжность** → **04** или **01**.  
2. **Если хотите максимум впечатления от AI и продукта** и готовы жёстко резать scope → **02**.  
3. **Если сильны в доменной логике, таблицах, инвариантах** → **05**.  
4. **Если любите NLP/персонажей и умеете формализовать state** → **03**, но только с явной схемой памяти и адаптации.

Практическое правило: берите то, где за 1–2 дня уже виден полный сценарий из «Как проверить», а не только красивый первый экран.

## Моя рекомендация

Для типичного тестового — **04 Переводчик животных** или **01 Календарь**.  
Если хотите выделиться сильнее и готовы к риску объёма — **02** или **05**.

Если скажете стек (React/Vue и т.д.), сколько дней есть и что хотите подчеркнуть (UI / AI / backend-логика), сузим до одного варианта и набросаем минимальный scope «чтобы точно сдать».

## 6. Пользователь

Давай возьмём вариант 05, от ларька до сети, но сделаем его не как игру, а как симулятор, сосредоточившись на удобстве UI, а не развлекательной части. Что было написано в задании в плане адаптации ?

## 7. Ассистент

В **05** про адаптацию написано так:

**В списке задач (п. 8):**
> Добавить адаптацию одной из систем по накопленным данным. Например, менять спрос на основе прошлых продаж.

**В «Важной логике»:**
> Адаптация влияет на будущие действия, но не меняет проведённые операции. Сохраняйте её параметры и добавьте сброс.

**В «Как проверить»:**
> …Покажите развитие бизнеса и изменение поведения после накопления данных.

Плюс общие правила из `СНАЧАЛА_ПРОЧИТАЙТЕ.md`:
- адаптация к новым данным/действиям пользователя (веса, правила; переобучать модель не обязательно);
- показать, какие данные изменили поведение;
- сохранить параметры адаптации и дать сброс;
- в README описать сигналы адаптации, начальные параметры, правила изменения и ограничения.

Итого по смыслу: одна система (логично — спрос), учится на истории продаж, влияет только на будущее, параметры видны и сбрасываются.

Направление «симулятор учёта/операций, а не игра» хорошо стыкуется с заданием: игровой мир там скорее про подачу, а ядро — остатки, деньги, операции, автоматизация и адаптация спроса.

## 8. Пользователь

Можем ли сделать всё чисто на фронте, чтобы пользователь мог открыть github pages страницу и у него всё работало и сохралялось в localstorage и выгрузка в json ?

## 9. Ассистент

Да. Для **05** чисто фронт + GitHub Pages + `localStorage` + выгрузка/загрузка JSON — нормальный и даже удобный вариант.

Почему это стыкуется с заданием:
- внешние API не нужны: товары, операции, остатки, деньги, этапы, автоматизация и адаптация спроса считаются локально;
- «сохранять прогресс после перезапуска» закрывается `localStorage`;
- JSON-export/import усиливает проверку: бэкап, перенос между устройствами, демо с готовым набором операций.

На что смотреть:
- лимит `localStorage` (~5 MB) — для прототипа хватит; при большой генерации операций можно держать разумный объём или чистить старые периоды;
- SPA на Pages: `vite`/`next` static export + правильные пути (`base` для project pages);
- в README явно описать: где лежит state, как сбросить адаптацию, как выгрузить/загрузить JSON.

Итого: делать backend не обязательно; для симулятора учёта это как раз самый чистый стек под сдачу.

## 10. Пользователь

Какой лучше выбрать фраемворк или библиотеку, react, vue, что-то другое, легковесное может что-то ? Что лучше подойдёт под задачу ?

## 11. Ассистент

Для этого симулятора важнее **удобные таблицы + много связанного состояния**, а не «самый лёгкий бандл».

## Что лучше подойдёт

**Если уже знаете React — берите React (Vite).**  
Лучший практический выбор под задачу: экосистема под таблицы/фильтры (`TanStack Table`), формы, состояние. Для GitHub Pages — обычный Vite SPA. `Next.js` здесь лишний.

**Если React не принципиально — Vue 3 + Vite** часто даже удобнее: реактивность хорошо ложится на остатки, деньги, адаптацию спроса и автозаказы без лишнего boilerplate.

**«Легковесное» осмысленно только если хотите Svelte.**  
Меньше кода, быстро собирается, отлично для локального state + `localStorage`. Минус — меньше готовых «взрослых» table-решений, чем у React.

## Что не советую

- **Чистый JS/HTML** — таблицы, фильтры, этапы сети и сверка итогов быстро станут болью.
- **Alpine / jQuery-подход** — слишком тесно для объёма доменной логики.
- **Preact ради веса** — выигрыш маленький, а привычные библиотеки иногда хуже стыкуются.

## Практическая рекомендация

| Ваш контекст | Выбор |
|---|---|
| Знакомы с React | **React + Vite + TypeScript** |
| Хотите быстрее и чище реактивность | **Vue 3 + Vite** |
| Хотите максимально лёгкий и приятный DX | **Svelte + Vite** |

Для сдачи я бы ставил на **React + Vite + TS** (или Vue, если он вам роднее): не из‑за моды, а потому что UI симулятора (операции, поиск, остатки, правила, адаптация) там проще довести до аккуратного рабочего прототипа.

Если скажете, на чём уже писали больше всего, зафиксируем один стек и минимальный набор библиотек (роутер, таблица, хранение).

## 12. Пользователь

Я это задание буду решать при помощи ИИ, у меня есть общее понимание JS и TS, давай возьмём TypeScipt как язык для проекта, какую под него библиотеку лучше подобрать, мне нужно чтобы и UI можно было написать и готовые компоненты нормально собрать, и ИИ то есть ты хорошо знал эту систему, библиотеку ?

## 13. Ассистент

Бери **React + Vite + TypeScript + Ant Design**.

Почему именно это под тебя и под задачу:
- **TypeScript** — первоклассная поддержка.
- **React** — лучше всего известен ИИ, меньше сюрпризов в генерации кода.
- **Ant Design** — сразу даёт таблицы, фильтры, формы, модалки, layout, статистику; идеально для симулятора учёта, а не «игрового» UI.
- Сборка на **Vite** просто деплоится на GitHub Pages.

Минимальный стек:
- `react` + `typescript` + `vite`
- `antd` (+ `@ant-design/icons`)
- `localStorage` + JSON export/import своими руками (без лишних библиотек)

Этого хватит. Роутер (`react-router`) — по желанию, если будут отдельные экраны (ларёк / магазин / сеть / настройки).

Альтернатива, если захочешь более «современный» вид: **React + Vite + TS + shadcn/ui**. Тоже хорошо знакома ИИ, но собирать придётся чуть больше руками. Для твоей задачи Ant Design практичнее.

Если ок — следующим шагом накидаю структуру проекта и что кладём в state/`localStorage`.

## 14. Пользователь

Давай тогда соберём структуру проекта, обозначим в файлах вроде agents.md принятые решения, давай будем сразу собирать структуру с тестами, с проверками, с чеком линтера и тп. Нужно использовать подход разработки через тестирование, сначала тест, потом код который его исправляет. При фиксе ошибок, сначала тест на ошибку, потом исправление кода.

## 15. Ассистент

Собираем каркас: React + Vite + TS + Ant Design, тесты, линтер и `AGENTS.md` с принятыми решениями и TDD.

<details><summary>Инструменты</summary>

- `GetDynamicTools`: namespace, toolName
- `Read`: path=~/.cursor/skills-cursor/create-rule/SKILL.md limit=80
- `Shell`: command=ls -la <repo> && node -v && npm -v description=Check workspace and Node versions

</details>

## 16. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Shell`: command=mkdir -p docs/assignment && mv *.md docs/assignment/ && npm create vite@latest . -- --template react-ts description=Move docs and scaffold Vite React TS

</details>

## 17. Ассистент

Каталог не пустой — создам проект во временной папке и перенесу файлы.

<details><summary>Инструменты</summary>

- `Shell`: command=npm create vite@latest retail-sim-tmp -- --template react-ts && cp -a retail-sim-tmp/. . && rm -rf retail-sim-tmp && ls -la && ls docs/assi… description=Scaffold Vite in temp, copy to root

</details>

## 18. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/package.json
- `Read`: path=<repo>/vite.config.ts
- `Read`: path=<repo>/tsconfig.app.json
- `Read`: path=<repo>/.oxlintrc.json
- `Read`: path=<repo>/.gitignore
- `Glob`: glob_pattern=src/**/*

</details>

## 19. Ассистент

Ставлю зависимости и собираю структуру, конфиги и правила TDD.

<details><summary>Инструменты</summary>

- `Shell`: command=npm install antd dayjs && npm install -D vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library… description=Install Ant Design, Vitest, Testing Library
- `Read`: path=<repo>/tsconfig.json
- `Read`: path=<repo>/src/main.tsx

</details>

## 20. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 21. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Write`: path=<repo>/package.json

</details>

## 22. Ассистент

Сверяю `package.json` с уже установленными версиями и допишу конфиги.

<details><summary>Инструменты</summary>

- `Shell`: command=node -e "const p=require('./package-lock.json'); console.log(p.packages['node_modules/react']?.version, p.packages['node_modules/antd']?.ve… description=Read installed package versions from lockfile

</details>

## 23. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm ls react antd vitest typescript vite oxlint prettier --depth=0 2>/dev/null; ls node_modules/@testing-library 2>/dev/null; ls node_modul… description=List installed top-level package versions

</details>

## 24. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/package.json
- `Write`: path=<repo>/vite.config.ts
- `Write`: path=<repo>/vitest.config.ts

</details>

## 25. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/vite.config.ts
- `Write`: path=<repo>/tsconfig.app.json
- `Write`: path=<repo>/.prettierrc.json
- `Write`: path=<repo>/.prettierignore
- `Write`: path=<repo>/.oxlintrc.json
- `Write`: path=<repo>/src/test/setup.ts

</details>

## 26. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm install && npm install -D @vitest/coverage-v8@^5.1.2 2>&1 | tail -30 description=Sync lockfile and match coverage to Vitest 5
- `Write`: path=<repo>/AGENTS.md

</details>

## 27. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/package.json
- `Write`: path=<repo>/.cursor/rules/tdd.mdc
- `Write`: path=<repo>/.cursor/rules/stack.mdc
- `Shell`: command=npm install 2>&1 | tail -40 description=Install deps with fixed coverage version

</details>

## 28. Ассистент

Пишу первый доменный тест (TDD) и минимальную структуру приложения.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/types.ts
- `Write`: path=<repo>/src/domain/operations.test.ts
- `Write`: path=<repo>/src/domain/operations.ts
- `Write`: path=<repo>/src/domain/index.ts
- `Write`: path=<repo>/src/storage/.gitkeep
- `Write`: path=<repo>/src/ui/.gitkeep
- `Write`: path=<repo>/src/app/App.tsx

</details>

## 29. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/main.tsx
- `Write`: path=<repo>/src/index.css
- `Write`: path=<repo>/README.md
- `Read`: path=<repo>/tsconfig.node.json
- `Read`: path=<repo>/index.html

</details>

## 30. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/tsconfig.node.json
- `Write`: path=<repo>/index.html
- `StrReplace`: path=<repo>/.gitignore
- `Shell`: command=rm -f src/App.tsx src/App.css src/assets/react.svg src/assets/hero.png src/assets/vite.svg && npm run check 2>&1 description=Remove scaffold leftovers and run full check

</details>

## 31. Ассистент

TypeScript 7 убрал `baseUrl` — поправлю `paths`.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/tsconfig.app.json
- `Shell`: command=npm run check 2>&1 description=Re-run full project quality check

</details>

## 32. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/.prettierignore
- `Shell`: command=npx prettier --write AGENTS.md src tsconfig.json README.md index.html vite.config.ts vitest.config.ts package.json .oxlintrc.json .prettier… description=Format project files and re-run check

</details>

## 33. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/vite.config.ts
- `StrReplace`: path=<repo>/vitest.config.ts
- `Shell`: command=npm run build 2>&1 | tail -25 && node -e "const p=require('./package.json'); console.log(JSON.stringify(p.devDependencies,null,2))" description=Verify production build and package versions

</details>

## 34. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run check 2>&1 | tail -30 && ls -la && ls src && ls .cursor/rules description=Final check and list project structure
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 35. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/vitest.config.ts

</details>

## 36. Ассистент

Каркас готов: `npm run check` и `npm run build` проходят, 4 доменных теста зелёные.

## Что сделано

**Стек:** TypeScript + React + Vite + Ant Design  
**Качество:** Vitest, Oxlint, Prettier, `npm run check`  
**Документы решений:** `AGENTS.md` + `.cursor/rules/tdd.mdc` + `stack.mdc`  
**Задания:** перенесены в `docs/assignment/`

## Структура

```
src/app       — корень UI (Ant Design)
src/domain    — бизнес-логика + первые тесты поставки/продажи
src/storage   — под localStorage / JSON
src/ui        — экраны симулятора
src/test      — setup Vitest
```

## TDD зафиксирован

В `AGENTS.md` и правилах Cursor: сначала тест → потом код; при баге сначала регрессионный тест.

Уже есть вертикальный срез домена: `applySupply` / `applySale` с инвариантами кассы и остатков.

## Команды

```bash
npm run dev
npm run test:watch   # TDD-цикл
npm run check        # typecheck + lint + format + test
```

Дальше логичный шаг по TDD: вывод денег владельцу (`withdraw`) или `storage` (localStorage + JSON). Куда идём?

## 37. Пользователь

Давай соберём минимальный интерфейс системы, и сделаем тесты на интерфейс, чтобы сейчас собрать инфраструктуру интерфейсных тестов.

## 38. Ассистент

Соберём минимальный UI и инфраструктуру UI-тестов по TDD: сначала тесты, затем код под них.

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/app/App.tsx
- `Read`: path=<repo>/src/test/setup.ts
- `Read`: path=<repo>/AGENTS.md limit=80
- `Read`: path=<repo>/src/domain/types.ts limit=60

</details>

## 39. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments
- `Write`: path=<repo>/src/test/setup.ts
- `Write`: path=<repo>/src/test/fixtures.ts
- `Write`: path=<repo>/src/test/render.tsx

</details>

## 40. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `Write`: path=<repo>/src/app/App.test.tsx

</details>

## 41. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 | tail -50 description=Run tests to confirm UI tests fail
- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 42. Ассистент

Тесты красные — собираю минимальный UI под них.

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/domain/money.ts
- `Write`: path=<repo>/src/domain/money.test.ts
- `Write`: path=<repo>/src/domain/initialState.ts
- `Write`: path=<repo>/src/domain/stageLabels.ts
- `Write`: path=<repo>/src/ui/SimulatorPage.tsx
- `Write`: path=<repo>/src/app/App.tsx
- `StrReplace`: path=<repo>/src/domain/index.ts

</details>

## 43. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 description=Run all tests after UI implementation

</details>

## 44. Ассистент

Две проблемы: `InputNumber` склеивает цифры при вводе, а ошибка домена вылетает из updater `setState`. Исправляю оба места.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `Write`: path=<repo>/src/test/form.ts
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.test.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.test.tsx

</details>

## 45. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npm run test 2>&1 | tail -60 description=Re-run tests after UI fixes

</details>

## 46. Ассистент

Локализую сообщения домена и поправлю API Alert под Ant Design 6.

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/domain/operations.ts
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/AGENTS.md

</details>

## 47. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=npx prettier --write src AGENTS.md && npm run check 2>&1 | tail -40 description=Format and run full quality check

</details>

## 48. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `Write`: path=<repo>/src/test/providers.tsx
- `Write`: path=<repo>/src/test/render.tsx

</details>

## 49. Ассистент

<details><summary>Инструменты</summary>

- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `StrReplace`: path=<repo>/src/ui/SimulatorPage.tsx
- `Shell`: command=npx prettier --write src/ui/SimulatorPage.tsx src/test && npm run check 2>&1 | tail -35 description=Format and re-run full check

</details>

## 50. Ассистент

<details><summary>Инструменты</summary>

- `CallDynamicTool`: namespace, toolName, arguments

</details>

## 51. Ассистент

Готово: минимальный UI + инфраструктура UI-тестов, `npm run check` зелёный (9 тестов).

## Инфраструктура UI-тестов

| Файл | Назначение |
| --- | --- |
| `src/test/setup.ts` | jest-dom, `matchMedia`, `ResizeObserver` |
| `src/test/providers.tsx` | Ant Design `ConfigProvider` |
| `src/test/render.tsx` | `renderUi()` + `userEvent` |
| `src/test/fixtures.ts` | тестовое состояние |
| `src/test/form.ts` | `setQuantity()` для InputNumber |

## Минимальный интерфейс

`SimulatorPage`: этап, касса, средства владельца, количество, поставка/продажа, таблицы остатков и операций, ошибки домена.

## Тесты

- `App.test.tsx` — монтирование оболочки  
- `SimulatorPage.test.tsx` — поставка, продажа, отказ при нехватке остатка  

Дальше логично: вывод средств владельцу или `localStorage` + JSON — тоже через TDD.

