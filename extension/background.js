const DEFAULT_TITLE_ON = 'Скрыть панель Rework'
const DEFAULT_TITLE_OFF = 'Показать панель Rework'

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get({ enabled: true })
  if (stored.enabled == null) await chrome.storage.local.set({ enabled: true })
  await chrome.action.setTitle({ title: stored.enabled === false ? DEFAULT_TITLE_OFF : DEFAULT_TITLE_ON })
  const tabs = await chrome.tabs.query({})
  await Promise.all(tabs.map((tab) => inject(tab)))
})

chrome.action.onClicked.addListener(async (tab) => {
  const stored = await chrome.storage.local.get({ enabled: true })
  const enabled = stored.enabled === false
  await chrome.storage.local.set({ enabled })
  await chrome.action.setTitle({ title: enabled ? DEFAULT_TITLE_ON : DEFAULT_TITLE_OFF })
  if (!tab.id) return
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'rework:visibility', enabled })
  } catch {
    if (enabled) await inject(tab)
  }
})

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-inspect') return
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'rework:inspect' })
  } catch {
    await inject(tab)
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'rework:inspect' })
    } catch {
      // Страницы chrome:// не принимают скрипт.
    }
  }
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'rework:api') {
    proxy(message.url, message.init).then(sendResponse)
    return true
  }
  if (message?.type === 'rework:draft') {
    saveDraft(sender, message.draft).then(() => sendResponse({ ok: true }))
    return true
  }
  if (message?.type === 'rework:draft:get') {
    readDraft(sender).then(sendResponse)
    return true
  }
  if (message?.type === 'rework:options') {
    chrome.runtime.openOptionsPage()
    return false
  }
  if (message?.type === 'rework:badge') {
    const tabId = sender.tab?.id
    if (!tabId) return false
    const text = message.count > 0 ? String(message.count) : ''
    chrome.action.setBadgeText({ text, tabId })
    chrome.action.setBadgeBackgroundColor({ color: '#e8ff47', tabId })
    if (chrome.action.setBadgeTextColor) {
      chrome.action.setBadgeTextColor({ color: '#141414', tabId })
    }
    return false
  }
  return false
})

async function inject(tab) {
  if (!tab?.id || !injectable(tab.url || '')) return
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] })
  } catch {
    // Встроенные страницы Chrome не принимают расширение.
  }
}

function injectable(url) {
  return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://')
}

async function proxy(url, init) {
  if (!isLocalBridge(url)) {
    return { ok: false, status: 0, body: { error: 'Мост должен быть на localhost' } }
  }
  try {
    const response = await fetch(url, {
      method: init?.method || 'GET',
      headers: init?.headers || {},
      body: init?.body,
    })
    const text = await response.text()
    let body = {}
    try {
      body = text ? JSON.parse(text) : {}
    } catch {
      body = { error: text.slice(0, 300) || 'Пустой ответ моста' }
    }
    return { ok: response.ok, status: response.status, body }
  } catch {
    return {
      ok: false,
      status: 0,
      body: { error: 'Мост не запущен. В папке инструмента выполните npm run bridge' },
    }
  }
}

function isLocalBridge(url) {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
  } catch {
    return false
  }
}

function draftKey(sender) {
  return sender.tab?.id ? `draft:${sender.tab.id}` : ''
}

const draftTail = new Map()

function saveDraft(sender, draft) {
  const key = draftKey(sender)
  if (!key) return Promise.resolve()
  const prev = draftTail.get(key) || Promise.resolve()
  const next = prev.then(async () => {
    if (!draft) await chrome.storage.session.remove(key)
    else await chrome.storage.session.set({ [key]: draft })
  })
  draftTail.set(key, next.catch(() => {}))
  return next
}

async function readDraft(sender) {
  const key = draftKey(sender)
  if (!key) return { draft: null }
  const data = await chrome.storage.session.get(key)
  return { draft: data[key] || null }
}
