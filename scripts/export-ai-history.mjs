#!/usr/bin/env node
/**
 * Exports local AI coding history for this repository into docs/ai-history.
 *
 * Sources:
 *  - Cursor agent transcripts:
 *      ~/.cursor/projects/<project-slug>/agent-transcripts/<session>/<session>.jsonl
 *  - ZCode CLI sessions:
 *      ~/.zcode/cli/db/db.sqlite (session/message/part tables)
 *
 * OpenCode sessions are exported separately.
 *
 * Usage: npm run ai-history
 * Overrides: CURSOR_PROJECT_DIR, ZCODE_DB
 */
import { DatabaseSync } from 'node:sqlite'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outRoot = path.join(rootDir, 'docs/ai-history')
const cursorOutDir = path.join(outRoot, 'cursor')
const zcodeOutDir = path.join(outRoot, 'zcode')
const opencodeOutDir = path.join(outRoot, 'opencode')

const projectSlug = rootDir.split(path.sep).filter(Boolean).join('-')
const cursorProjectDir =
  process.env.CURSOR_PROJECT_DIR ?? path.join(os.homedir(), '.cursor', 'projects', projectSlug)
const zcodeDbPath =
  process.env.ZCODE_DB ?? path.join(os.homedir(), '.zcode', 'cli', 'db', 'db.sqlite')
const opencodeDbPath =
  process.env.OPENCODE_DB ?? path.join(os.homedir(), '.local/share/opencode/opencode.db')

const SECRET_PATTERNS = [
  [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    '[REDACTED PRIVATE KEY]',
  ],
  [/\b(sk-(?:proj-|ant-)?[A-Za-z0-9_-]{16,})\b/g, '[REDACTED_API_KEY]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED_AWS_KEY]'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, '[REDACTED_GITHUB_TOKEN]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[REDACTED_GITHUB_TOKEN]'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[REDACTED_SLACK_TOKEN]'],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_GOOGLE_KEY]'],
  [/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{20,}/gi, '$1[REDACTED]'],
  [
    /\b((?:api[_-]?key|token|secret|password|passwd|authorization|access[_-]?key)\s*[:=]\s*['"]?)([^\s'"`,;]{8,})/gi,
    '$1[REDACTED]',
  ],
  [/\b([A-Z0-9_]*(?:API_KEY|TOKEN|SECRET|PASSWORD))\s*=\s*[^\s]+/g, '$1=[REDACTED]'],
]

function redact(text) {
  let result = String(text)
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    result = result.replace(pattern, replacement)
  }
  return result.replaceAll(rootDir, '<repo>').replaceAll(os.homedir(), '~')
}

function truncate(text, max = 180) {
  const value = String(text).replace(/\s+/g, ' ').trim()
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function formatDate(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return {
    iso: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`,
    slug: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`,
  }
}

function slugify(text) {
  const map = {
    а: 'a',
    б: 'b',
    в: 'v',
    г: 'g',
    д: 'd',
    е: 'e',
    ё: 'e',
    ж: 'zh',
    з: 'z',
    и: 'i',
    й: 'y',
    к: 'k',
    л: 'l',
    м: 'm',
    н: 'n',
    о: 'o',
    п: 'p',
    р: 'r',
    с: 's',
    т: 't',
    у: 'u',
    ф: 'f',
    х: 'h',
    ц: 'c',
    ч: 'ch',
    ш: 'sh',
    щ: 'sch',
    ъ: '',
    ы: 'y',
    ь: '',
    э: 'e',
    ю: 'yu',
    я: 'ya',
  }
  return text
    .toLowerCase()
    .split('')
    .map((char) => map[char] ?? char)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function stripPromptTags(text) {
  return text
    .replace(/<timestamp>[\s\S]*?<\/timestamp>/g, '')
    .replace(/<user_query>([\s\S]*?)<\/user_query>/g, '$1')
    .replace(/<image_files>[\s\S]*?<\/image_files>/g, ' [изображение] ')
    .replace(/\[Image\]/g, ' [изображение] ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Removes prompt wrappers but keeps the author's line breaks. */
function cleanUserText(text) {
  return text
    .replace(/<timestamp>[\s\S]*?<\/timestamp>\s*/g, '')
    .replace(/<user_query>([\s\S]*?)<\/user_query>/g, '$1')
    .trim()
}

const TOOL_FIELDS = [
  'command',
  'workdir',
  'path',
  'file_path',
  'filePath',
  'pattern',
  'glob',
  'glob_pattern',
  'target_directory',
  'query',
  'description',
  'url',
  'offset',
  'limit',
  'name',
]

function summarizeToolUse(name, input) {
  const bits = []
  for (const field of TOOL_FIELDS) {
    const value = input?.[field]
    if (value !== undefined && value !== null && value !== '') {
      bits.push(`${field}=${truncate(value, 140)}`)
    }
  }
  if (bits.length === 0) {
    const keys = Object.keys(input ?? {})
    if (keys.length > 0) bits.push(keys.slice(0, 4).join(', '))
  }
  return `\`${name}\`${bits.length > 0 ? `: ${bits.join(' ')}` : ''}`
}

// ---------------------------------------------------------------------------
// Cursor
// ---------------------------------------------------------------------------

function collectCursorTranscripts(dir) {
  const files = []
  if (!existsSync(dir)) return files
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && entry.name.endsWith('.jsonl')) files.push(full)
    }
  }
  walk(dir)
  return files
}

function parseCursorSession(file) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)
  const blocks = []
  let firstUserText = ''
  let timestamp = null

  for (const line of lines) {
    let entry
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    const content = entry.message?.content
    if (!Array.isArray(content)) continue

    const texts = []
    const tools = []
    for (const item of content) {
      if (item.type === 'text' && item.text) texts.push(item.text)
      else if (item.type === 'tool_use') tools.push(summarizeToolUse(item.name, item.input))
    }

    if (entry.role === 'user' && texts.length > 0) {
      const text = texts.join('\n\n')
      if (!firstUserText) {
        firstUserText = text
        const match = text.match(/<timestamp>([^<]+)<\/timestamp>/)
        if (match) {
          const cleaned = match[1].replace(/\s*\([^)]*\)\s*$/, '')
          const parsed = new Date(cleaned)
          if (!Number.isNaN(parsed.getTime())) timestamp = parsed
        }
      }
      blocks.push({ role: 'user', texts: texts.map(cleanUserText).filter(Boolean), tools })
    } else if (entry.role === 'assistant') {
      if (texts.length > 0 || tools.length > 0) blocks.push({ role: 'assistant', texts, tools })
    }
  }

  if (!timestamp) timestamp = statSync(file).mtime
  return { id: path.basename(file, '.jsonl'), file, blocks, firstUserText, timestamp }
}

function renderCursorSession(session, parentId) {
  const title = redact(stripPromptTags(session.firstUserText)) || `Сессия ${session.id.slice(0, 8)}`
  const { iso } = formatDate(session.timestamp)
  const lines = [
    `# Cursor: ${title}`,
    '',
    `- Дата: ${iso} (локальное время)`,
    `- Сессия: \`${session.id}\``,
    ...(parentId ? [`- Родительская сессия: \`${parentId}\``] : []),
    `- Источник: \`${session.file.replace(os.homedir(), '~')}\``,
    '',
    '> Текст пользователя и ответы ассистента приведены полностью; вызовы инструментов',
    '> сокращены до имени и ключевых аргументов. Результаты инструментов не включены.',
    '',
  ]

  let index = 0
  for (const block of session.blocks) {
    index += 1
    lines.push(`## ${index}. ${block.role === 'user' ? 'Пользователь' : 'Ассистент'}`, '')
    for (const text of block.texts) {
      const cleaned = redact(text).trim()
      if (cleaned) lines.push(cleaned, '')
    }
    if (block.tools.length > 0) {
      lines.push('<details><summary>Инструменты</summary>', '')
      for (const tool of block.tools) lines.push(`- ${redact(tool)}`)
      lines.push('', '</details>', '')
    }
  }

  return { title, markdown: `${lines.join('\n')}\n` }
}

function exportCursor() {
  mkdirSync(cursorOutDir, { recursive: true })
  const files = collectCursorTranscripts(cursorProjectDir)
  if (files.length === 0) {
    console.log(`Cursor: транскрипты не найдены (${cursorProjectDir})`)
    return []
  }

  const sessions = files.map(parseCursorSession).sort((a, b) => a.timestamp - b.timestamp)
  const exported = []
  const seenIds = new Set()

  for (const session of sessions) {
    // Cursor sometimes keeps the same subagent transcript both at the top level
    // and under <parent>/subagents; export each session id once.
    if (seenIds.has(session.id)) continue
    seenIds.add(session.id)
    const parentDir = path.basename(path.dirname(path.dirname(session.file)))
    const isSubagent = path.basename(path.dirname(session.file)) === 'subagents'
    const parentId = isSubagent ? parentDir : null
    const { title, markdown } = renderCursorSession(session, parentId)
    const { slug } = formatDate(session.timestamp)
    const filename = `${slug}-${slugify(title) || 'session'}-${session.id.slice(0, 8)}.md`
    const target = path.join(cursorOutDir, filename)
    writeFileSync(target, markdown)
    exported.push({
      source: 'Cursor',
      subagent: isSubagent,
      title,
      date: session.timestamp,
      file: path.relative(outRoot, target),
    })
  }

  console.log(`Cursor: экспортировано сессий — ${exported.length}`)
  return exported
}

// ---------------------------------------------------------------------------
// ZCode
// ---------------------------------------------------------------------------

function exportZcode() {
  if (!existsSync(zcodeDbPath)) {
    console.log(`ZCode: база не найдена (${zcodeDbPath})`)
    return []
  }
  mkdirSync(zcodeOutDir, { recursive: true })

  const db = new DatabaseSync(zcodeDbPath, { readOnly: true })
  const exported = []
  try {
    const sessions = db
      .prepare(
        `select id, title, directory, time_created
         from session
         where directory = ? or owner_project_path = ?
         order by time_created`,
      )
      .all(rootDir, rootDir)

    for (const session of sessions) {
      const rows = db
        .prepare(
          `select m.id as message_id, m.time_created as message_time, m.data as message_data,
                  p.data as part_data, p.sequence as part_sequence, p.time_created as part_time
           from message m
           left join part p on p.message_id = m.id
           where m.session_id = ?
           order by m.time_created, m.id, p.sequence, p.time_created`,
        )
        .all(session.id)

      const messages = new Map()
      let compacted = false
      for (const row of rows) {
        let message
        let part
        try {
          message = JSON.parse(row.message_data)
          part = row.part_data ? JSON.parse(row.part_data) : null
        } catch {
          continue
        }
        if (!messages.has(row.message_id)) {
          messages.set(row.message_id, {
            role: message.role,
            source: message.metadata?.source ?? null,
            time: row.message_time,
            blocks: [],
          })
        }
        if (!part) continue

        const messageEntry = messages.get(row.message_id)
        if (part.type === 'compaction') {
          compacted = true
          continue
        }
        if (part.type === 'text') {
          if (part.synthetic) continue
          if (part.metadata?.visibility === 'model-only') continue
          if (messageEntry.role === 'user' && messageEntry.source !== null) continue
          if (messageEntry.role === 'assistant' && message.metadata?.source === 'model') continue
          const text = String(part.text ?? '').trim()
          if (text) messageEntry.blocks.push({ kind: 'text', text })
        } else if (part.type === 'tool') {
          const input = part.state?.input
          const status = part.state?.status ? ` [${part.state.status}]` : ''
          messageEntry.blocks.push({
            kind: 'tool',
            text: `${summarizeToolUse(part.tool ?? 'tool', input)}${status}`,
          })
        }
      }

      const date = new Date(Number(session.time_created))
      const { slug, iso } = formatDate(date)
      const title = redact(session.title || `Сессия ${session.id.slice(0, 8)}`)
      const lines = [
        `# ZCode: ${title}`,
        '',
        `- Дата: ${iso} (локальное время)`,
        `- Сессия: \`${session.id}\``,
        `- Источник: \`${zcodeDbPath.replace(os.homedir(), '~')}\``,
        '',
        '> Текст пользователя и ответы ассистента приведены; вызовы инструментов',
        '> сокращены. Reasoning модели и результаты инструментов не включены.',
        ...(compacted ? ['> Контекст сессии сжимался, часть ранней переписки недоступна.'] : []),
        '',
      ]

      let index = 0
      for (const message of messages.values()) {
        if (message.blocks.length === 0) continue
        index += 1
        lines.push(`## ${index}. ${message.role === 'user' ? 'Пользователь' : 'Ассистент'}`, '')
        const texts = message.blocks.filter((block) => block.kind === 'text')
        const tools = message.blocks.filter((block) => block.kind === 'tool')
        for (const block of texts) lines.push(redact(block.text).trim(), '')
        if (tools.length > 0) {
          lines.push('<details><summary>Инструменты</summary>', '')
          for (const tool of tools) lines.push(`- ${redact(tool.text)}`)
          lines.push('', '</details>', '')
        }
      }

      const filename = `${slug}-${slugify(title) || 'session'}-${session.id.slice(0, 8)}.md`
      const target = path.join(zcodeOutDir, filename)
      writeFileSync(target, `${lines.join('\n')}\n`)
      exported.push({
        source: 'ZCode',
        subagent: false,
        title,
        date,
        file: path.relative(outRoot, target),
      })
    }
  } finally {
    db.close()
  }

  console.log(`ZCode: экспортировано сессий — ${exported.length}`)
  return exported
}

// ---------------------------------------------------------------------------
// OpenCode
// ---------------------------------------------------------------------------

function exportOpencode() {
  if (!existsSync(opencodeDbPath)) {
    console.log(`OpenCode: база не найдена (${opencodeDbPath})`)
    return []
  }
  mkdirSync(opencodeOutDir, { recursive: true })

  const db = new DatabaseSync(opencodeDbPath, { readOnly: true })
  const exported = []
  try {
    const sessions = db
      .prepare(
        `select id, title, directory, parent_id, time_created
         from session_v2
         where directory = ?
         order by time_created`,
      )
      .all(rootDir)

    for (const session of sessions) {
      const messages = db
        .prepare(
          `select id, type, seq, time_created, data
           from session_message
           where session_id = ?
           order by seq`,
        )
        .all(session.id)
      const parts = db
        .prepare(
          `select message_id, ordinal, type, data
           from session_part
           where session_id = ?
           order by message_id, ordinal`,
        )
        .all(session.id)

      const partsByMessage = new Map()
      for (const part of parts) {
        const list = partsByMessage.get(part.message_id) ?? []
        list.push(part)
        partsByMessage.set(part.message_id, list)
      }

      const blocks = []
      let compacted = false

      for (const row of messages) {
        let data
        try {
          data = JSON.parse(row.data)
        } catch {
          continue
        }

        if (row.type === 'compaction') {
          compacted = true
          continue
        }

        if (row.type === 'user') {
          const texts = new Set()
          const direct = String(data.text ?? '').trim()
          if (direct) texts.add(direct)
          for (const part of partsByMessage.get(row.id) ?? []) {
            if (part.type !== 'text') continue
            try {
              const parsed = JSON.parse(part.data)
              const text = String(parsed.text ?? '').trim()
              if (text) texts.add(text)
            } catch {
              // ignore malformed part
            }
          }
          if (texts.size > 0) {
            blocks.push({ role: 'user', texts: [...texts], tools: [] })
          }
          continue
        }

        if (row.type !== 'assistant') continue

        const texts = []
        const tools = []
        for (const part of partsByMessage.get(row.id) ?? []) {
          let parsed
          try {
            parsed = JSON.parse(part.data)
          } catch {
            continue
          }
          if (part.type === 'text') {
            if (parsed.synthetic || parsed.metadata?.visibility === 'model-only') continue
            const text = String(parsed.text ?? '').trim()
            if (text) texts.push(text)
          } else if (part.type === 'tool') {
            const status = parsed.state?.status ? ` [${parsed.state.status}]` : ''
            tools.push(`${summarizeToolUse(parsed.name ?? 'tool', parsed.state?.input)}${status}`)
          }
        }
        if (texts.length > 0 || tools.length > 0) {
          blocks.push({ role: 'assistant', texts, tools })
        }
      }

      const date = new Date(Number(session.time_created))
      const { slug, iso } = formatDate(date)
      const title = redact(session.title || `Сессия ${session.id.slice(0, 8)}`)
      const lines = [
        `# OpenCode: ${title}`,
        '',
        `- Дата: ${iso} (локальное время)`,
        `- Сессия: \`${session.id}\``,
        ...(session.parent_id ? [`- Родительская сессия: \`${session.parent_id}\``] : []),
        `- Источник: \`${opencodeDbPath.replace(os.homedir(), '~')}\``,
        '',
        '> Текст пользователя и ответы ассистента приведены; вызовы инструментов',
        '> сокращены. Reasoning модели и результаты инструментов не включены.',
        ...(compacted ? ['> Контекст сессии сжимался, часть ранней переписки недоступна.'] : []),
        '',
      ]

      let index = 0
      for (const block of blocks) {
        index += 1
        lines.push(`## ${index}. ${block.role === 'user' ? 'Пользователь' : 'Ассистент'}`, '')
        for (const text of block.texts) lines.push(redact(text).trim(), '')
        if (block.tools.length > 0) {
          lines.push('<details><summary>Инструменты</summary>', '')
          for (const tool of block.tools) lines.push(`- ${redact(tool)}`)
          lines.push('', '</details>', '')
        }
      }

      const filename = `${slug}-${slugify(title) || 'session'}-${session.id.slice(0, 8)}.md`
      const target = path.join(opencodeOutDir, filename)
      writeFileSync(target, `${lines.join('\n')}\n`)
      exported.push({
        source: 'OpenCode',
        subagent: Boolean(session.parent_id),
        title,
        date,
        file: path.relative(outRoot, target),
      })
    }
  } finally {
    db.close()
  }

  console.log(`OpenCode: экспортировано сессий — ${exported.length}`)
  return exported
}

// ---------------------------------------------------------------------------
// Index
// ---------------------------------------------------------------------------

function countEntries(entries, source, subagent) {
  return entries.filter((entry) => entry.source === source && entry.subagent === subagent).length
}

function writeIndex(entries) {
  const sorted = [...entries].sort((a, b) => a.date - b.date)
  const lines = [
    '# История работы с AI',
    '',
    'Экспорт локальных сессий AI-инструментов по этому репозиторию.',
    '',
    '- Cursor: начало разработки проекта (декабрь 2026).',
    '- ZCode: аудит карты города (декабрь 2026).',
    '- OpenCode: сессии и суб-агенты по этому репозиторию (см. ниже).',
    '',
    'Тексты пользователя и ответы ассистента сохранены; вызовы инструментов сокращены,',
    'результаты инструментов и reasoning модели не включены. Секреты и домашние пути',
    'автоматически заменены при экспорте.',
    '',
    `Всего сессий: **${sorted.length}** (Cursor: ${countEntries(sorted, 'Cursor', false)}, суб-агенты Cursor: ${countEntries(sorted, 'Cursor', true)}, ZCode: ${countEntries(sorted, 'ZCode', false)}, OpenCode: ${countEntries(sorted, 'OpenCode', false)}, суб-агенты OpenCode: ${countEntries(sorted, 'OpenCode', true)}).`,
    '',
    '## Порядок сессий',
    '',
    '| # | Дата | Инструмент | Тема | Файл |',
    '| - | ---- | ---------- | ---- | ---- |',
  ]

  sorted.forEach((entry, index) => {
    const { iso } = formatDate(entry.date)
    const source = `${entry.source}${entry.subagent ? ' (суб-агент)' : ''}`
    const title = redact(entry.title).replaceAll('|', '\\|').slice(0, 90)
    lines.push(
      `| ${index + 1} | ${iso} | ${source} | ${title} | [${path.basename(entry.file)}](${entry.file}) |`,
    )
  })

  lines.push(
    '',
    '## OpenCode',
    '',
    'Экспорт OpenCode читает `~/.local/share/opencode/opencode.db` и включает текущую сессию',
    'и её суб-агентов. Текущая сессия может быть неполной: повторяйте `npm run ai-history`',
    'после завершения работы.',
    '',
    '## Как обновить',
    '',
    '```bash',
    'npm run ai-history',
    '```',
    '',
    'Скрипт: `scripts/export-ai-history.mjs`. Источники можно переопределить через',
    '`CURSOR_PROJECT_DIR`, `ZCODE_DB` и `OPENCODE_DB`.',
    '',
  )

  writeFileSync(path.join(outRoot, 'README.md'), lines.join('\n'))
}

rmSync(cursorOutDir, { recursive: true, force: true })
rmSync(zcodeOutDir, { recursive: true, force: true })
rmSync(opencodeOutDir, { recursive: true, force: true })
mkdirSync(outRoot, { recursive: true })

const entries = [...exportCursor(), ...exportZcode(), ...exportOpencode()]
writeIndex(entries)
console.log(`Индекс: ${path.relative(rootDir, path.join(outRoot, 'README.md'))}`)
