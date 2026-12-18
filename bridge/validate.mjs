export class PayloadError extends Error {
  constructor(message) {
    super(message)
    this.name = 'PayloadError'
    this.status = 400
  }
}

export function validatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new PayloadError('Пустой запрос')
  }

  const projectPath = clip(body.projectPath, 500).trim()
  if (!projectPath) throw new PayloadError('Укажите папку проекта')
  if (projectPath.includes('\0')) throw new PayloadError('Некорректный путь проекта')

  const rawChanges = Array.isArray(body.changes) ? body.changes : []
  if (rawChanges.length > 40) throw new PayloadError('Слишком много элементов')

  const changes = rawChanges
    .map(sanitizeChange)
    .filter((change) => change.edits.length > 0 || change.content.length > 0 || change.removed)
  const additions = sanitizeAdditions(body.additions)
  if (changes.length === 0 && additions.length === 0) throw new PayloadError('Нет изменений')

  const viewport = body.viewport && typeof body.viewport === 'object'
    ? { width: finite(body.viewport.width), height: finite(body.viewport.height) }
    : { width: 0, height: 0 }

  return {
    projectPath,
    pageUrl: clip(body.pageUrl, 2000),
    pageTitle: clip(body.pageTitle, 300),
    colorScheme: body.colorScheme === 'dark' ? 'dark' : 'light',
    viewport,
    changes,
    additions,
  }
}

function sanitizeChange(change) {
  if (!change || typeof change !== 'object') return { edits: [], content: [], removed: false }
  const edits = Array.isArray(change.edits) ? change.edits.slice(0, 60).map(sanitizeEdit).filter(Boolean) : []
  return {
    selector: clip(change.selector, 400),
    tag: clip(change.tag, 40),
    id: clip(change.id, 120),
    classes: stringList(change.classes, 12, 80),
    text: clip(change.text, 160),
    html: clip(change.html, 700),
    attributes: sanitizeAttributes(change.attributes),
    framework: sanitizeFramework(change.framework),
    instances: change.scope === 'instance' ? 1 : Math.min(500, Math.max(1, finite(change.instances) || 1)),
    scope: change.scope === 'instance' ? 'instance' : 'component',
    removed: change.removed === true,
    edits,
    content: sanitizeContent(change.content),
  }
}

function sanitizeContent(list) {
  if (!Array.isArray(list)) return []
  return list.slice(0, 12).map((item) => {
    const name = clip(item?.name, 40)
    if (!/^(?:text(?::\d+(?:\.\d+)*)?|value|placeholder|alt|src|href|aria-label|title)$/.test(name)) return null
    return {
      name,
      from: clip(item?.from, 2000),
      to: clip(item?.to, 2000),
    }
  }).filter(Boolean)
}

function sanitizeAdditions(list) {
  if (list == null) return []
  if (!Array.isArray(list)) throw new PayloadError('Некорректный список элементов')
  if (list.length > 20) throw new PayloadError('Слишком много новых элементов')
  return list.map(sanitizeAddition).filter(Boolean)
}

function sanitizeAddition(item) {
  if (!item || typeof item !== 'object') return null
  const kinds = new Set(['text', 'button', 'block', 'image', 'duplicate', 'component'])
  const kind = kinds.has(item.kind) ? item.kind : 'block'
  const anchor = item.anchor && typeof item.anchor === 'object' ? {
    tag: clip(item.anchor.tag, 40),
    id: clip(item.anchor.id, 120),
    classes: stringList(item.anchor.classes, 12, 80),
    text: clip(item.anchor.text, 160),
    component: clip(item.anchor.component, 80),
    framework: sanitizeFramework(item.anchor.framework),
  } : null
  return {
    id: clip(item.id, 40),
    kind,
    position: item.position === 'inside' ? 'inside' : 'after',
    anchorSelector: clip(item.anchorSelector, 400),
    tag: clip(item.tag, 40),
    text: clip(item.text, 160),
    classes: stringList(item.classes, 12, 80),
    html: clip(item.html, 700),
    component: clip(item.component, 80),
    file: clip(item.file, 300),
    anchor,
  }
}

function sanitizeEdit(edit) {
  if (!edit || typeof edit !== 'object') return null
  const property = clip(edit.property, 60).trim().toLowerCase()
  if (!/^[a-z-]{2,60}$/.test(property)) return null
  const to = clip(edit.to, 500).trim()
  if (!to) return null
  return {
    property,
    from: clip(edit.from, 500).trim(),
    to,
  }
}

function sanitizeFramework(list) {
  if (!Array.isArray(list)) return []
  return list.slice(0, 8).map((item) => ({
    framework: clip(item?.framework, 20),
    name: clip(item?.name, 80),
    file: clip(item?.file, 300),
    line: finite(item?.line) || null,
  })).filter((item) => item.name || item.file)
}

function sanitizeAttributes(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const entries = []
  for (const [key, raw] of Object.entries(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    if (!/^[a-zA-Z0-9_:-]{1,40}$/.test(key)) continue
    entries.push([key, clip(raw, 160)])
    if (entries.length >= 20) break
  }
  return Object.fromEntries(entries)
}

function stringList(value, maxItems, maxLength) {
  if (!Array.isArray(value)) return []
  return value.slice(0, maxItems).map((item) => clip(item, maxLength)).filter(Boolean)
}

function clip(value, max) {
  if (typeof value !== 'string') return ''
  return value.length > max ? value.slice(0, max) : value
}

function finite(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.round(number) : 0
}
