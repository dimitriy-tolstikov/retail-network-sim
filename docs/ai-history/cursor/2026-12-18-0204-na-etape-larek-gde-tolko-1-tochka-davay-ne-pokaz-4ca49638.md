# Cursor: На этапе Ларёк, где только 1 точка, давай не показывать строку с выбором точки, то есть "Точка: Ларёк №1" не показываем, только когда их становится больше одной нужно отображать.

- Дата: 2026-12-18 02:04 (локальное время)
- Сессия: `4ca49638-1887-4761-a870-6f132c511ca0`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/4ca49638-1887-4761-a870-6f132c511ca0/4ca49638-1887-4761-a870-6f132c511ca0.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

На этапе Ларёк, где только 1 точка, давай не показывать строку с выбором точки, то есть "Точка: Ларёк №1" не показываем, только когда их становится больше одной нужно отображать.

## 2. Ассистент

Ищем в коде, где отображается выбор точки.

<details><summary>Инструменты</summary>

- `Grep`: pattern=Точка glob=**/*.{tsx,ts}
- `Grep`: pattern=Ларёк glob=**/*.tsx

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/StorePointSelector.tsx
- `Grep`: pattern=StorePointSelector glob=**/*

</details>

## 4. Ассистент

<details><summary>Инструменты</summary>

- `Grep`: pattern=StorePointSelector|Выбор точки glob=**/*.test.*
- `Read`: path=<repo>/src/ui/SimulatorShell.tsx limit=90

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/ActiveStorePanel.tsx
- `Grep`: pattern=ActiveStorePanel glob=**/*

</details>

## 6. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/SimulatorShell.test.tsx
- `Glob`: glob_pattern=**/fixtures.ts

</details>

## 7. Ассистент

Добавляю тест и правку в `StorePointSelector`: скрывать выбор, когда точка одна.

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/test/fixtures.ts limit=40
- `Glob`: glob_pattern=**/*.test.tsx target_directory=<repo>/src/ui/components

</details>

## 8. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/src/ui/components/StatusBar.test.tsx limit=30

</details>

## 9. Ассистент

<details><summary>Инструменты</summary>

- `Write`: path=<repo>/src/ui/components/StorePointSelector.test.tsx
- `StrReplace`: path=<repo>/src/ui/components/StorePointSelector.tsx

</details>

## 10. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npm run test -- src/ui/components/StorePointSelector.test.tsx && npm run check description=Run StorePointSelector tests and full check

</details>

## 11. Ассистент

<details><summary>Инструменты</summary>

- `Shell`: command=cd <repo> && npx prettier --write src/ui/components/StorePointSelector.test.tsx && npm run check description=Format test file and rerun full check

</details>

## 12. Ассистент

Сделано в `StorePointSelector`: блок с подписью «Точка:» и переключателем точек не рендерится, если в состоянии **не больше одной** точки (`stores.length <= 1`). На этапе «Ларёк» с единственным «Ларёк №1» полоска выбора не показывается; появится снова, когда точек станет две и больше (второй ларёк, магазин в сети и т.д.).

Добавлены тесты в `StorePointSelector.test.tsx`; `npm run check` проходит.

Заголовок карточки на главной «Точка: Ларёк №1» в `ActiveStorePanel` не трогал — это не строка выбора. Если его тоже нужно убрать при одной точке, напишите.

