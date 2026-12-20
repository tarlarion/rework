import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { buildPrompt } from './prompt.mjs'
import { validatePayload } from './validate.mjs'

loadEnvFile()

const PORT = Number(process.env.REWORK_PORT || 47321)
const jobs = new Map()
const root = path.resolve(import.meta.dirname, '..')

function loadEnvFile() {
  const file = path.join(import.meta.dirname, '.env')
  if (!fs.existsSync(file)) return
  const text = fs.readFileSync(file, 'utf8')
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (key && process.env[key] == null) process.env[key] = value
  }
}

function json(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  })
  res.end(payload)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 1_500_000) {
        reject(Object.assign(new Error('Слишком большой запрос'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      if (!text) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(text))
      } catch {
        reject(Object.assign(new Error('Некорректный JSON'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function resolveProject(input) {
  const resolved = path.resolve(input)
  if (resolved === path.parse(resolved).root) {
    throw Object.assign(new Error('Укажите папку проекта, а не корень диска'), { status: 400 })
  }
  let real = resolved
  try {
    real = fs.realpathSync(resolved)
  } catch {
    throw Object.assign(new Error('Папка проекта не найдена'), { status: 400 })
  }
  if (!fs.statSync(real).isDirectory()) {
    throw Object.assign(new Error('Путь проекта должен быть папкой'), { status: 400 })
  }
  return real
}

function writeInbox(projectPath, payload) {
  const dir = path.join(projectPath, '.cursor')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'rework-inbox.json')
  fs.writeFileSync(file, `${JSON.stringify({ ...payload, createdAt: new Date().toISOString() }, null, 2)}\n`)
  return file
}

function jobView(job) {
  return {
    jobId: job.id,
    status: job.status,
    summary: job.summary || '',
    error: job.error || '',
    inbox: job.inbox || '',
  }
}

const queue = []
let pumping = false

async function startRework(body) {
  const payload = validatePayload(body)
  payload.projectPath = resolveProject(payload.projectPath)

  const job = {
    id: crypto.randomUUID(),
    status: 'running',
    summary: '',
    error: '',
    inbox: '',
  }
  jobs.set(job.id, job)

  try {
    writeInbox(payload.projectPath, payload)
    job.inbox = '.cursor/rework-inbox.json'
  } catch (error) {
    job.inboxError = error instanceof Error ? error.message : 'Не удалось записать запрос'
  }

  const apiKey = process.env.CURSOR_API_KEY?.trim()
  if (!apiKey) {
    job.status = 'saved'
    job.error = job.inbox
      ? 'Запрос записан в .cursor/rework-inbox.json. Добавьте CURSOR_API_KEY в bridge/.env и нажмите Rework ещё раз.'
      : `Не удалось записать запрос: ${job.inboxError || 'нет доступа к папке'}`
    console.log(`Rework ${job.id}: сохранён без агента`)
    return jobView(job)
  }

  const note = [payload.comment ? 'комментарий' : '', payload.moves?.length ? `${payload.moves.length} перест.` : ''].filter(Boolean).join(', ')
  console.log(`Rework ${job.id}: ${payload.changes.length} элем., ${payload.additions.length} нов.${note ? `, ${note}` : ''} → ${payload.projectPath}`)
  queue.push({ job, payload, apiKey })
  void pump()
  return jobView(job)
}

async function pump() {
  if (pumping) return
  pumping = true
  try {
    while (queue.length) {
      const next = queue.shift()
      await runAgent(next.job, next.payload, next.apiKey)
    }
  } finally {
    pumping = false
    if (queue.length) void pump()
  }
}

async function runAgent(job, payload, apiKey) {
  try {
    const { Agent } = await import('@cursor/sdk')
    const result = await Agent.prompt(buildPrompt(payload), {
      apiKey,
      name: 'Rework',
      model: { id: process.env.REWORK_MODEL?.trim() || 'composer-2.5' },
      local: {
        cwd: payload.projectPath,
        settingSources: ['project'],
      },
    })
    if (result.status === 'finished') {
      job.status = 'finished'
      job.summary = (result.result || 'Готово.').slice(0, 2000)
    } else {
      job.status = 'error'
      job.error = result.error?.message || result.result || `Агент завершился со статусом ${result.status}`
    }
  } catch (error) {
    job.status = 'error'
    job.error = error instanceof Error ? error.message : 'Не удалось запустить агента'
  }
  console.log(`Rework ${job.id}: ${job.status}`)
}

function health() {
  return {
    ok: true,
    defaultProject: process.env.REWORK_PROJECT || '',
    hasKey: Boolean(process.env.CURSOR_API_KEY?.trim()),
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'GET' && url.pathname === '/health') {
      json(res, 200, health())
      return
    }
    if (req.method === 'POST' && url.pathname === '/rework') {
      const body = await readBody(req)
      json(res, 202, await startRework(body))
      return
    }
    const match = url.pathname.match(/^\/jobs\/([0-9a-f-]{36})$/i)
    if (req.method === 'GET' && match) {
      const job = jobs.get(match[1])
      if (!job) {
        json(res, 404, { error: 'Задача не найдена' })
        return
      }
      json(res, 200, jobView(job))
      return
    }
    json(res, 404, { error: 'Не найдено' })
  } catch (error) {
    const status = error.status || 500
    json(res, status, { error: error instanceof Error ? error.message : 'Ошибка моста' })
  }
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Порт ${PORT} занят. Закройте другой мост или задайте REWORK_PORT.`)
    process.exit(1)
  }
  throw error
})

server.listen(PORT, '127.0.0.1', () => {
  const key = process.env.CURSOR_API_KEY?.trim() ? 'ключ есть' : 'ключа нет'
  console.log(`Rework слушает http://127.0.0.1:${PORT} (${key})`)
  console.log(`Расширение: ${path.join(root, 'extension')}`)
  if (!process.env.CURSOR_API_KEY?.trim()) {
    console.log('Создайте bridge/.env со строкой CURSOR_API_KEY=...')
    console.log('Пока ключа нет, кнопка только сохраняет .cursor/rework-inbox.json')
  }
})
