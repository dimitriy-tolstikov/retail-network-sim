# Cursor: In <repo>/docs/assignment/, read the file that starts with СНАЧАЛА (intro/common requirements for all test assignments) - filename may have Cyrillic encoding. Also briefly skim other assignment files only if they clarify submission format. Extract ALL common delivery/submission requirements that apply to assignment 05: - What to submit (repo, screenshots, README, AI history) - Tech constraints if any - Evaluation criteria - Demo/deploy expectations - Any rules about originality, AI usage documentation, etc. Return a clear bullet list of mandatory submission items and evaluation expectations. Read the actual file content.

- Дата: 2026-12-17 17:51 (локальное время)
- Сессия: `0abd1f69-2dc7-41ed-8e9c-2e0ec07ce756`
- Родительская сессия: `4af4177c-e037-49d1-9f89-56aa9fbb1b5f`
- Источник: `~/.cursor/projects/home-user-Files-Git-clients-CashFactory-Test/agent-transcripts/4af4177c-e037-49d1-9f89-56aa9fbb1b5f/subagents/0abd1f69-2dc7-41ed-8e9c-2e0ec07ce756.jsonl`

> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов
> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.

## 1. Пользователь

In <repo>/docs/assignment/, read the file that starts with СНАЧАЛА (intro/common requirements for all test assignments) - filename may have Cyrillic encoding. Also briefly skim other assignment files only if they clarify submission format.

Extract ALL common delivery/submission requirements that apply to assignment 05:
- What to submit (repo, screenshots, README, AI history)
- Tech constraints if any
- Evaluation criteria
- Demo/deploy expectations
- Any rules about originality, AI usage documentation, etc.

Return a clear bullet list of mandatory submission items and evaluation expectations. Read the actual file content.

## 2. Ассистент

I'll locate the intro file that starts with «СНАЧАЛА» and pull out the shared delivery requirements for assignment 05.

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step
- `Glob`: glob_pattern=**/* target_directory=<repo>/docs/assignment
- `Shell`: command=ls -la <repo>/docs/assignment/ | od -c | head -5; ls -la ~/Files/Git/clients/CashFactory-Te… description=List assignment docs with encoding

</details>

## 3. Ассистент

<details><summary>Инструменты</summary>

- `Read`: path=<repo>/docs/assignment/СНАЧАЛА_ПРОЧИТАЙТЕ.md
- `Read`: path=<repo>/docs/assignment/05_ОТ_ЛАРЬКА_ДО_СЕТИ.md
- `Grep`: path=<repo>/docs/assignment pattern=сдать|сдач|README|скрин|репозитор|GitHub|демо|deploy|оригинал|ИИ|AI|критер|оценк|формат|Pages|локальн|истор

</details>

## 4. Ассистент

The intro file path has a Cyrillic encoding quirk; I'll read it via the shell with the exact filename.

<details><summary>Инструменты</summary>

- `Shell`: command=python3 - <<'PY' from pathlib import Path p = Path('<repo>/docs/assignment') for f in sorted(p.iterd… description=Read intro file via Python UTF-8

</details>

## 5. Ассистент

<details><summary>Инструменты</summary>

- `UpdateCurrentStep`: current_step, final_summary, completed_subtitle

</details>

## 6. Ассистент

Source: `<repo>/docs/assignment/СНАЧАЛА_ПРОЧИТАЙТЕ.md`  
Assignment 05 (`05_ОТ_ЛАРЬКА_ДО_СЕТИ.md`) only adds: submit **repo, screenshots, README, AI history** and points to that intro. No extra submission format.

### Mandatory submission items
- **Working prototype** of one chosen assignment (here: 05)
- **Link to repository** with source code
- **Screenshots** of main screens
- **README** covering:
  - how to run
  - how to verify / check
  - data used
  - logic
  - external services
  - known limitations
  - **adaptation**: signals, initial parameters, change rules, limitations
  - **where state is stored** and **how to reset it**
  - key code/design decisions (expected to be explainable)
- **Readable AI work history**: your prompts + tool replies  
  - export from the tool or save as files  
  - no per-action report required  
  - if several chats: attach all and state order  
  - if part unavailable: say so in writing
- **No secrets** in project or AI history (keys, passwords, personal data)  
  - if a key is needed to run: document how to get it and where to put it  
  - if a service is unavailable for reviewers: include sample data and how to enable real calls

### Optional / demo
- **Live demo link** (“working version”) — **optional** (“при желании”)
- Later stage may include a **walkthrough + Q&A** on implementation (not part of initial package)

### Tech / process constraints (common)
- **Any stack**, AI tools, libraries, APIs — free choice; AI allowed at all stages
- **No paid access provided** by them; use free services or your own subscriptions
- **Paid subscription must not be required** for reviewers to check the project
- Design, architecture, extras — your choice; **main scenario must work**
- UI must be understandable after each action (visual style + usability matter)
- **Adaptation** to new data / user actions is required (e.g. factor weights/rules; retraining a model is **not** required)
- Show **which data changed behavior**; **persist adaptation params** and provide a **reset**

### Evaluation expectations (stated / implied)
There is **no numbered scoring rubric**. They say they care about:
- how you **think**
- how you **use AI**
- how you **work with data**
- how you **verify the result**
- that the **core scenario works**
- that the **UI is clear**
- that **adaptation is visible, persisted, and resettable**
- that README/docs make **run, check, state, adaptation, and limits** clear
- ability to **explain key decisions** (and possibly demo later)

### Assignment 05 note (product, not extra delivery format)
05 restates the same deliverables and adds domain/UI checks (supply/sale, automation visibility, stage progression, etc.) — those are **feature requirements**, not additional packaging rules beyond the intro.

