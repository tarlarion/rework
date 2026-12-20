(() => {
  if (globalThis.__rework) return
  globalThis.__rework = true

  const DEFAULT_BRIDGE = 'http://127.0.0.1:47321'
  const LAYOUT = [
    ['display', 'Тип'],
    ['flex-direction', 'Направление'],
    ['flex-wrap', 'Перенос'],
    ['justify-content', 'По главной'],
    ['align-items', 'По поперечной'],
    ['align-content', 'Ряды'],
    ['gap', 'Интервал'],
    ['width', 'Ширина'],
    ['height', 'Высота'],
    ['min-width', 'Мин. ширина'],
    ['min-height', 'Мин. высота'],
    ['max-width', 'Макс. ширина'],
    ['max-height', 'Макс. высота'],
    ['padding-top', 'Отступ сверху'],
    ['padding-right', 'Отступ справа'],
    ['padding-bottom', 'Отступ снизу'],
    ['padding-left', 'Отступ слева'],
    ['margin-top', 'Снаружи сверху'],
    ['margin-right', 'Снаружи справа'],
    ['margin-bottom', 'Снаружи снизу'],
    ['margin-left', 'Снаружи слева'],
    ['position', 'Позиция'],
    ['top', 'Сверху'],
    ['right', 'Справа'],
    ['bottom', 'Снизу'],
    ['left', 'Слева'],
    ['z-index', 'Слой'],
    ['overflow', 'Обрезка'],
    ['object-fit', 'Вписывание'],
  ]
  const APPEARANCE = [
    ['opacity', 'Прозрачность'],
    ['border-radius', 'Скругление'],
  ]
  const FILL = [
    ['background-color', 'Цвет'],
  ]
  const STROKE = [
    ['border-color', 'Цвет'],
    ['border-width', 'Толщина'],
    ['border-style', 'Стиль'],
    ['outline-color', 'Цвет снаружи'],
    ['outline-width', 'Толщина снаружи'],
    ['outline-style', 'Стиль снаружи'],
  ]
  const TEXT = [
    ['color', 'Цвет'],
    ['font-family', 'Шрифт'],
    ['font-size', 'Размер'],
    ['font-weight', 'Насыщенность'],
    ['font-style', 'Начертание'],
    ['line-height', 'Межстрочный'],
    ['letter-spacing', 'Трекинг'],
    ['text-align', 'Выравнивание'],
    ['text-decoration-line', 'Подчёркивание'],
    ['text-transform', 'Регистр'],
    ['white-space', 'Перенос'],
  ]
  const EFFECTS = [
    ['box-shadow', 'Тень'],
    ['filter', 'Фильтр'],
    ['backdrop-filter', 'Фильтр фона'],
    ['transform', 'Трансформация'],
  ]
  const GROUPS = [
    ['Макет', LAYOUT],
    ['Вид', APPEARANCE],
    ['Заливка', FILL],
    ['Обводка', STROKE],
    ['Текст', TEXT],
    ['Эффекты', EFFECTS],
  ]
  const SUGGESTIONS = {
    display: ['block', 'flex', 'grid', 'inline-flex', 'inline-block', 'none'],
    position: ['static', 'relative', 'absolute', 'fixed', 'sticky'],
    'text-align': ['start', 'center', 'end', 'justify'],
    'font-weight': ['300', '400', '500', '600', '700', '800'],
    'font-style': ['normal', 'italic'],
    'justify-content': ['flex-start', 'center', 'flex-end', 'space-between', 'space-around'],
    'align-items': ['stretch', 'flex-start', 'center', 'flex-end'],
    'align-content': ['stretch', 'flex-start', 'center', 'space-between'],
    'flex-direction': ['row', 'column'],
    'flex-wrap': ['nowrap', 'wrap'],
    overflow: ['visible', 'hidden', 'auto', 'scroll'],
    'text-decoration-line': ['none', 'underline', 'line-through'],
    'text-transform': ['none', 'uppercase', 'lowercase', 'capitalize'],
    'white-space': ['normal', 'nowrap', 'pre-wrap'],
    'border-style': ['none', 'solid', 'dashed', 'dotted'],
    'outline-style': ['none', 'solid', 'dashed', 'dotted'],
    'object-fit': ['fill', 'contain', 'cover', 'none'],
    'font-family': ['inherit', 'Inter, sans-serif', 'Georgia, serif', 'ui-monospace, monospace'],
  }
  const COLOR_PROPS = new Set(['color', 'background-color', 'border-color', 'outline-color'])
  const LENGTH_PROPS = new Set([
    'font-size', 'letter-spacing', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border-width', 'border-radius', 'outline-width', 'top', 'right', 'bottom', 'left', 'gap',
  ])
  const KNOWN = new Set([...GROUPS.flatMap(([, props]) => props.map(([name]) => name)), 'grid-template-columns', 'grid-template-rows'])
  const SKIP_COMPONENTS = new Set(['Fragment', 'Suspense', 'StrictMode', 'Router', 'Route', 'Routes', 'Provider', 'Consumer', 'Link', 'Outlet', 'Switch', 'Transition', 'Context'])

  const state = {
    enabled: true,
    inspecting: true,
    sending: false,
    waitEls: [],
    selectedKey: '',
    selectedKeys: [],
    hoverEl: null,
    sessions: new Map(),
    additions: [],
    moves: [],
    addPlace: 'after',
    inline: null,
    comment: '',
    status: '',
    statusKind: '',
    grid: {
      numbers: true,
      sizes: false,
      areas: true,
    },
  }
  const restored = new Set()
  let persistTimer = 0
  let syncFrame = 0
  let previewFrame = 0
  let blockPageEvents = false
  let blockTimer = 0
  let inlineHold = false
  let openChoice = null
  let drag = null
  let followToken = 0
  let commentEpoch = 0
  let gridListTimer = 0
  const gridShown = new Set()
  const gridColor = new WeakMap()
  let gridColorIndex = 0
  const GRID_COLORS = ['#1a73e8', '#e37400', '#0d9488', '#9333ea', '#db2777', '#65a30d']

  const host = document.createElement('div')
  host.setAttribute('data-rework', '')
  const shadow = host.attachShadow({ mode: 'closed' })
  const cursorStyle = document.createElement('style')
  cursorStyle.textContent = 'html.rework-inspect, html.rework-inspect * { cursor: default !important; } html.rework-resize-ew, html.rework-resize-ew * { cursor: ew-resize !important; } html.rework-resize-ns, html.rework-resize-ns * { cursor: ns-resize !important; } html.rework-resize-nwse, html.rework-resize-nwse * { cursor: nwse-resize !important; } html.rework-resize-nesw, html.rework-resize-nesw * { cursor: nesw-resize !important; }'
  document.documentElement.classList.add('rework-inspect')
  document.documentElement.append(cursorStyle)
  host.style.display = 'none'
  document.documentElement.append(host)

  const hoverBox = box('hover')
  const selectedBox = box('selected')
  selectedBox.classList.add('is-current')
  for (const name of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
    const handle = h('i', { class: `handle ${name}`, title: 'Тяните размер. Shift сохраняет пропорции.' })
    handle.addEventListener('pointerdown', (event) => startResize(event, name))
    selectedBox.append(handle)
  }
  selectedBox.append(selectionToolbar())
  const selectLayer = h('div', { class: 'select-layer' })
  const dropLine = h('div', { class: 'drop-line', hidden: true })
  const waitLayer = h('div', { class: 'wait-layer' })
  const popover = h('section', { class: 'popover', hidden: true, role: 'dialog', 'aria-label': 'Свойства элемента' })
  const popoverHead = h('div', { class: 'popover-head', title: 'Потяните, чтобы переместить' })
  const popoverBody = h('div', { class: 'popover-body' })
  const commentInput = h('textarea', {
    class: 'comment',
    rows: '3',
    spellcheck: 'true',
    placeholder: 'Что сделать, даже если стили не менялись',
    'aria-label': 'Комментарий',
  })
  commentInput.addEventListener('input', () => {
    state.comment = commentInput.value
    updateDock()
    persistDraft()
  })
  const commentBox = h('div', { class: 'comment-box' }, [
    h('span', {}, ['Комментарий']),
    commentInput,
  ])
  popover.append(popoverHead, popoverBody, commentBox)

  const settings = h('section', { class: 'settings', hidden: true, role: 'dialog', 'aria-label': 'Подключение проекта' })
  const projectInput = h('input', {
    type: 'text',
    spellcheck: 'false',
    autocomplete: 'off',
    placeholder: '/Users/name/dev/app',
  })
  const bridgeInput = h('input', {
    type: 'text',
    spellcheck: 'false',
    autocomplete: 'off',
  })
  const settingsButton = h('button', {
    type: 'button',
    class: 'ghost',
    'aria-expanded': 'false',
    onclick: () => toggleSettings(),
  }, ['Настройки'])
  const inspectButton = h('button', {
    type: 'button',
    class: 'inspect',
    'aria-pressed': 'true',
    'aria-label': 'Выбор элемента',
    title: 'Выбор элемента',
    onclick: () => setInspecting(!state.inspecting),
  }, [cursorIcon()])
  const gridButton = h('button', {
    type: 'button',
    class: 'inspect',
    'aria-pressed': 'false',
    'aria-label': 'Линии сетки',
    title: 'Линии сетки',
    onclick: () => toggleGrid(),
  }, [icon('grid')])
  const gridOverlay = h('div', { class: 'page-grid', hidden: true })
  const gridList = h('div', { class: 'grid-list' })
  const gridPanel = h('section', { class: 'popover grid-panel', hidden: true, role: 'dialog', 'aria-label': 'CSS-сетки' }, [
    h('div', { class: 'popover-head', title: 'Потяните, чтобы переместить' }, [
      h('span', { class: 'grip', title: 'Переместить панель' }),
      h('div', { class: 'popover-copy' }, [
        h('strong', { class: 'popover-title' }, ['Сетки']),
      ]),
      h('button', { type: 'button', class: 'close', 'aria-label': 'Закрыть', onclick: () => toggleGrid(false) }, ['Закрыть']),
    ]),
    h('div', { class: 'grid-body' }, [
      h('div', { class: 'grid-options' }, [
        gridOption('numbers', 'Номера линий'),
        gridOption('sizes', 'Размеры дорожек'),
        gridOption('areas', 'Имена областей'),
      ]),
      gridList,
    ]),
  ])
  const addMenu = h('div', { class: 'add-menu', hidden: true, role: 'menu' }, [
    h('div', { class: 'grip', title: 'Переместить панель' }),
    h('div', { class: 'add-place', role: 'radiogroup', 'aria-label': 'Куда поставить' }, [
      h('button', { type: 'button', role: 'radio', 'data-place': 'after', class: 'is-on', 'aria-checked': 'true', onclick: () => setAddPlace('after') }, ['После']),
      h('button', { type: 'button', role: 'radio', 'data-place': 'inside', 'aria-checked': 'false', onclick: () => setAddPlace('inside') }, ['Внутрь']),
    ]),
    h('button', { type: 'button', role: 'menuitem', onclick: () => addElement('text') }, ['Текст']),
    h('button', { type: 'button', role: 'menuitem', onclick: () => addElement('button') }, ['Кнопка']),
    h('button', { type: 'button', role: 'menuitem', onclick: () => addElement('block') }, ['Блок']),
    h('button', { type: 'button', role: 'menuitem', onclick: () => addElement('image') }, ['Картинка']),
    h('button', { type: 'button', role: 'menuitem', onclick: () => addElement('duplicate') }, ['Дублировать']),
  ])
  const targetName = h('strong', {}, ['Ткните в элемент'])
  const statusLine = h('span', { class: 'status', hidden: true, role: 'status' })
  const resetButton = h('button', {
    type: 'button',
    class: 'ghost',
    hidden: true,
    onclick: () => resetAll(),
  }, ['Сбросить'])
  const countNode = h('span', { class: 'count' }, ['0'])
  const reworkButton = h('button', {
    type: 'button',
    class: 'rework',
    hidden: true,
    onclick: () => sendRework(),
  }, ['Rework', countNode])
  const dot = h('span', { class: 'dot', title: 'Мост' })

  settings.append(
    h('div', { class: 'popover-head', title: 'Потяните, чтобы переместить' }, [
      h('span', { class: 'grip', title: 'Переместить панель' }),
      h('div', { class: 'popover-copy' }, [
        h('strong', { class: 'popover-title' }, ['Проект']),
      ]),
      h('button', {
        type: 'button',
        class: 'close',
        'aria-label': 'Закрыть',
        onclick: () => closeSettings(),
      }, ['×']),
    ]),
    h('div', { class: 'settings-body' }, [
      h('label', {}, [h('span', {}, ['Папка проекта']), projectInput]),
      h('p', { class: 'hint' }, ['Папка с кодом этой страницы. Агент правит стили именно там.']),
      h('label', {}, [h('span', {}, ['Адрес моста']), bridgeInput]),
      h('button', { type: 'button', class: 'ghost', onclick: () => chrome.runtime.sendMessage({ type: 'rework:options' }) }, ['Как подключить']),
    ]),
  )

  const dock = h('footer', { class: 'dock' }, [
    h('div', { class: 'brand', title: 'Потяните, чтобы переместить' }, [
      h('span', { class: 'grip', title: 'Переместить панель' }),
      h('i'),
      'Rework',
    ]),
    inspectButton,
    gridButton,
    h('div', { class: 'target' }, [targetName, statusLine]),
    dot,
    settingsButton,
    resetButton,
    reworkButton,
  ])

  const inlineEditor = h('textarea', {
    class: 'inline-editor',
    hidden: true,
    rows: '1',
    spellcheck: 'true',
    'aria-label': 'Текст на странице',
  })
  const root = h('div', { class: 'root' }, [gridOverlay, hoverBox, selectedBox, selectLayer, dropLine, waitLayer, popover, settings, gridPanel, addMenu, dock, inlineEditor])
  const styleTag = document.createElement('style')
  shadow.append(styleTag, root)

  projectInput.addEventListener('change', saveSettings)
  bridgeInput.addEventListener('change', () => {
    saveSettings()
    checkHealth()
  })

  window.addEventListener('pointermove', onPointerMove, true)
  window.addEventListener('pointerdown', onPointerDown, true)
  shadow.addEventListener('pointerdown', (event) => {
    if (!openChoice) return
    if (openChoice.menu.contains(event.target) || openChoice.button.contains(event.target)) return
    closeChoice()
  })
  popoverBody.addEventListener('scroll', () => closeChoice(), { passive: true })
  window.addEventListener('pointerup', onBlockedPageEvent, true)
  window.addEventListener('mousedown', onBlockedPageEvent, true)
  window.addEventListener('mouseup', onBlockedPageEvent, true)
  window.addEventListener('click', onBlockedPageEvent, true)
  window.addEventListener('click', onClickToEdit, true)
  window.addEventListener('dblclick', onDoubleClick, true)
  window.addEventListener('auxclick', onBlockedPageEvent, true)
  window.addEventListener('dragstart', onBlockedPageEvent, true)
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('scroll', scheduleSync, true)
  window.addEventListener('resize', () => {
    scheduleSync()
    clampMovedPanels()
    placeAddMenu()
  })
  enableDrag(popover, 'popover', '.popover-head')
  enableResize(popover)
  enableDrag(settings, 'settings', '.popover-head')
  enableDrag(dock, 'dock', '.brand, .target')
  enableDrag(addMenu, 'add', '.grip')
  enableDrag(gridPanel, 'grid', '.popover-head')
  new MutationObserver(() => {
    if (state.additions.some((item) => !item.node?.isConnected)) additionsNeedStick()
    scheduleGridList()
  }).observe(document.documentElement, { childList: true, subtree: true })

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'rework:visibility') {
      state.enabled = Boolean(message.enabled)
      applyVisibility()
    }
    if (message?.type === 'rework:inspect' && state.enabled) setInspecting(!state.inspecting)
  })

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return
    if (changes.enabled) {
      state.enabled = changes.enabled.newValue !== false
      applyVisibility()
    }
    if (changes.projectPath && shadow.activeElement !== projectInput) {
      projectInput.value = changes.projectPath.newValue || ''
    }
    if (changes.bridgeUrl && shadow.activeElement !== bridgeInput) {
      bridgeInput.value = changes.bridgeUrl.newValue || DEFAULT_BRIDGE
    }
  })

  void boot()

  async function boot() {
    styleTag.textContent = await loadCss()
    const stored = await chrome.storage.local.get({
      enabled: true,
      bridgeUrl: DEFAULT_BRIDGE,
      projectPath: '',
      panelPositions: {},
      pageGrid: null,
    })
    applyPanelPositions(stored.panelPositions)
    applyStoredGrid(stored.pageGrid)
    state.enabled = stored.enabled !== false
    projectInput.value = stored.projectPath || ''
    bridgeInput.value = stored.bridgeUrl || DEFAULT_BRIDGE
    applyVisibility()
    if (state.enabled) setInspecting(true)
    await checkHealth()
    await restoreDraft(false)
    window.setTimeout(() => restoreDraft(false), 1200)
    window.setTimeout(() => restoreDraft(true), 3200)
  }

  async function loadCss() {
    try {
      const response = await fetch(chrome.runtime.getURL('panel.css'))
      if (!response.ok) throw new Error('css')
      return await response.text()
    } catch {
      return '.dock{position:fixed;left:0;right:0;bottom:0;height:72px;display:flex;align-items:center;background:#141414;color:#fff;pointer-events:auto;z-index:1}'
    }
  }

  function applyVisibility() {
    host.style.display = state.enabled ? 'block' : 'none'
    if (!state.enabled) {
      setInspecting(false)
      settings.hidden = true
      settingsButton.setAttribute('aria-expanded', 'false')
    }
    updateDock()
  }

  function closeSettings() {
    settings.hidden = true
    settingsButton.setAttribute('aria-expanded', 'false')
  }

  function toggleSettings() {
    const open = settings.hidden
    settings.hidden = !open
    settingsButton.setAttribute('aria-expanded', open ? 'true' : 'false')
    if (open) projectInput.focus()
  }

  function saveSettings() {
    const projectPath = projectInput.value.trim()
    const bridgeUrl = bridgeInput.value.trim() || DEFAULT_BRIDGE
    bridgeInput.value = bridgeUrl
    chrome.storage.local.set({ projectPath, bridgeUrl }).catch(() => {})
  }

  function setInspecting(next) {
    if (!state.enabled) next = false
    state.inspecting = next
    inspectButton.setAttribute('aria-pressed', next ? 'true' : 'false')
    document.documentElement.classList.toggle('rework-inspect', next)
    if (!next) state.hoverEl = null
    scheduleSync()
  }

  function onPointerMove(event) {
    if (drag?.movable) {
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!drag.active && Math.hypot(dx, dy) >= 6) beginLayoutDrag()
      if (drag.active) {
        updateLayoutDrag(event.clientX, event.clientY)
        return
      }
    }
    if (!state.inspecting || !state.enabled) {
      return
    }
    if (event.composedPath().includes(host)) {
      state.hoverEl = null
      scheduleSync()
      return
    }
    state.hoverEl = hoverTarget(event.clientX, event.clientY)
    scheduleSync()
  }

  function armPageBlock() {
    blockPageEvents = true
    window.clearTimeout(blockTimer)
    blockTimer = window.setTimeout(() => {
      blockPageEvents = false
    }, 700)
  }

  function isPageGesture(event) {
    return (state.inspecting || blockPageEvents) && state.enabled && !event.composedPath().includes(host)
  }

  function stopPageGesture(event) {
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation()
  }

  function onPointerDown(event) {
    if (openChoice && !event.composedPath().includes(host)) closeChoice()
    if (!state.inspecting || !state.enabled) return
    if (event.composedPath().includes(host)) {
      const node = event.composedPath().find((item) => item instanceof Element)
      if (!node?.closest('.picker, .tool')) closeCanvasPicker()
      return
    }
    armPageBlock()
    stopPageGesture(event)
    const hit = pageTarget(event.clientX, event.clientY)
    if (event.detail > 1) {
      const selected = state.sessions.get(state.selectedKey)?.el
      const deeper = selected && hit ? drillTarget(selected, hit) : null
      if (!deeper && selected?.isConnected && hit && (hit === selected || selected.contains(hit))) beginInline(selected)
      return
    }
    if (event.shiftKey) {
      const target = shiftTarget(hit)
      if (target) select(target, { toggle: true })
      return
    }
    const current = state.sessions.get(state.selectedKey)?.el
    const inside = current?.isConnected && hit && (hit === current || current.contains(hit))
    const grabbed = inside ? current : uppermost(hit)
    if (!inside && grabbed) select(grabbed)
    if (grabbed && (inside || canDrag(grabbed))) {
      drag = {
        el: grabbed,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        movable: canDrag(grabbed),
        drill: inside ? drillTarget(current, hit) : null,
      }
    }
  }

  selectedBox.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('.handle, .tool, .picker')) return
    if (!state.inspecting || !state.enabled) return
    const selected = state.sessions.get(state.selectedKey)?.el
    if (!selected?.isConnected) return
    event.preventDefault()
    event.stopPropagation()
    const hit = pageTarget(event.clientX, event.clientY)
    if (event.shiftKey) {
      const target = shiftTarget(hit)
      if (target) select(target, { toggle: true })
      return
    }
    drag = {
      el: selected,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      movable: canDrag(selected),
      drill: drillTarget(selected, hit),
    }
  })

  function onBlockedPageEvent(event) {
    if (event.type === 'pointerup' || event.type === 'pointercancel') finishLayoutDrag(event.type === 'pointerup')
    if (!isPageGesture(event)) return
    stopPageGesture(event)
    if (event.type === 'click' || event.type === 'auxclick') {
      blockPageEvents = false
      window.clearTimeout(blockTimer)
    }
  }

  function onKeyDown(event) {
    if (!state.enabled) return
    if (drag?.active && event.key === 'Escape') {
      finishLayoutDrag(false)
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (event.key.startsWith('Arrow') && nudgeSelected(event)) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (event.key === 'Escape' && openChoice) {
      closeChoice()
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (state.inline && event.key === 'Escape') {
      finishInline()
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (event.key !== 'Escape') return
    if (!addMenu.hidden) {
      closeAddMenu()
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (!settings.hidden) {
      closeSettings()
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (!popover.hidden) {
      closePopover()
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (state.inspecting) {
      setInspecting(false)
      event.preventDefault()
      event.stopPropagation()
    }
  }

  function pageTarget(x, y) {
    const nodes = document.elementsFromPoint(x, y)
    for (const node of nodes) {
      if (!(node instanceof Element) || isOwn(node)) continue
      return node
    }
    return null
  }

  function isOwn(node) {
    return node === host || node === cursorStyle || node.getRootNode() === shadow
  }

  function onDoubleClick(event) {
    if (!state.enabled || !state.inspecting || event.composedPath().includes(host)) return
    const target = pageTarget(event.clientX, event.clientY)
    const selected = state.sessions.get(state.selectedKey)?.el
    if (!target || !selected?.isConnected || (target !== selected && !selected.contains(target))) return
    event.preventDefault()
    event.stopPropagation()
    beginInline(selected)
  }

  function hoverTarget(x, y) {
    const hit = pageTarget(x, y)
    if (!hit) return null
    const selected = selectedElementContaining(hit)
    if (selected?.isConnected && hit !== selected && selected.contains(hit)) return drillTarget(selected, hit)
    const outer = uppermost(hit)
    return selectionElements().includes(outer) ? null : outer
  }

  function uppermost(el) {
    if (!(el instanceof Element)) return null
    let top = el
    let node = el.parentElement
    while (node && node !== document.body && node !== document.documentElement) {
      if (isOwn(node) || isPageShell(node)) break
      if (canSelect(node)) top = node
      node = node.parentElement
    }
    return top
  }

  function isPageShell(el) {
    const rect = el.getBoundingClientRect()
    return rect.width >= window.innerWidth * 0.92 && rect.height >= window.innerHeight * 0.92
  }

  function canSelect(el) {
    if (!(el instanceof Element) || isOwn(el)) return false
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.display === 'contents' || style.visibility === 'hidden') return false
    const rect = el.getBoundingClientRect()
    return rect.width >= 2 && rect.height >= 2
  }

  function canDrag(el) {
    if (!canSelect(el) || el === document.body) return false
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') return false
    const parent = el.parentElement
    if (!parent || parent === document.documentElement) return false
    const blocked = new Set(['tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'table', 'col', 'colgroup', 'option'])
    if (blocked.has(el.tagName.toLowerCase()) || blocked.has(parent.tagName.toLowerCase())) return false
    return true
  }

  function siblingBoxes(parent, el) {
    return [...parent.children].filter((node) => node !== el && canSelect(node))
  }

  function beginLayoutDrag() {
    if (!drag?.el?.isConnected) {
      drag = null
      return
    }
    drag.active = true
    const members = dragMembers(drag.el)
    drag.homes = new Map()
    drag.fromSelectors = new Map()
    for (const node of members) {
      drag.homes.set(node, { parent: node.parentElement, next: node.nextSibling })
      drag.fromSelectors.set(node, selectorFor(node))
    }
    drag.home = drag.homes.get(drag.el)
    drag.fromSelector = drag.fromSelectors.get(drag.el)
    document.documentElement.classList.add('rework-dragging')
    setStatus('Отпустите между блоками, на край другого блока или в его центр.', 'info')
  }

  function updateLayoutDrag(x, y) {
    const slot = slotFor(drag.el, x, y)
    drag.slot = slot
    const many = drag.homes && drag.homes.size > 1
    if (!many && slot && slot.parent === drag.el.parentElement && slot.axis === flowAxis(slot.parent, siblingBoxes(slot.parent, drag.el))) moveToSlot(drag.el, slot)
    placeDropLine(drag.el, drag.slot)
  }

  function finishLayoutDrag(commit) {
    const current = drag
    if (!current) return
    drag = null
    dropLine.hidden = true
    document.documentElement.classList.remove('rework-dragging')
    if (!current.active) {
      if (commit && current.drill?.isConnected) select(current.drill)
      return
    }
    if (commit && current.slot) applySlot(current.el, current.slot, current)
    else restoreHomes(current)
    scheduleSync()
  }

  function shiftTarget(hit) {
    if (!(hit instanceof Element)) return null
    const current = state.sessions.get(state.selectedKey)?.el
    if (!current?.isConnected) return deepest(hit)
    if (hit === current || current.contains(hit)) return drillTarget(current, hit) || current
    const sibling = siblingOf(hit, current.parentElement)
    if (sibling) return sibling
    let ancestor = current.parentElement
    while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
      const match = siblingOf(hit, ancestor)
      if (match) return match
      ancestor = ancestor.parentElement
    }
    return deepest(hit)
  }

  function siblingOf(hit, parent) {
    if (!parent) return null
    let node = hit
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.parentElement === parent && canSelect(node)) return node
      node = node.parentElement
    }
    return null
  }

  function deepest(hit) {
    let node = hit
    while (node && node !== document.body && node !== document.documentElement) {
      if (canSelect(node)) return node
      node = node.parentElement
    }
    return null
  }

  function drillTarget(selected, hit) {
    if (!selected || !hit || hit === selected || !selected.contains(hit)) return null
    let next = null
    let node = hit
    while (node && node !== selected) {
      if (canSelect(node)) next = node
      node = node.parentElement
    }
    return next
  }

  function slotFor(el, x, y) {
    const target = dropContainer(el, x, y)
    const home = el.parentElement
    if (!target) return home ? slotInParent(el, home, x, y) : null
    if (target === home) return slotInParent(el, home, x, y)
    const edge = nearEdge(target.getBoundingClientRect(), x, y)
    if (edge && target.parentElement && canDropIn(target.parentElement, el)) return slotAround(el, target.parentElement, target, x, y, edge)
    if (canDropIn(target, el)) return slotInParent(el, target, x, y)
    return home ? slotInParent(el, home, x, y) : null
  }

  function dropContainer(el, x, y) {
    const nodes = document.elementsFromPoint(x, y)
    for (const node of nodes) {
      if (!(node instanceof Element) || isOwn(node) || node === el || el.contains(node)) continue
      if (node === document.body || node === document.documentElement) continue
      const container = acceptContainer(node, el)
      if (container) return container
    }
    return null
  }

  function acceptContainer(node, el) {
    let current = node
    while (current && current !== document.body && current !== document.documentElement) {
      if (current === el || el.contains(current)) return null
      if (canDropIn(current, el)) return current
      current = current.parentElement
    }
    return null
  }

  function canDropIn(parent, el) {
    if (!(parent instanceof Element) || parent === el || el.contains(parent) || isOwn(parent)) return false
    if (parent === document.documentElement) return false
    const blocked = new Set(['tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'table', 'col', 'colgroup', 'option'])
    if (blocked.has(parent.tagName.toLowerCase())) return false
    const inline = new Set(['span', 'a', 'button', 'label', 'strong', 'em', 'b', 'i', 'small', 'code', 'time'])
    const block = new Set(['div', 'section', 'article', 'ul', 'ol', 'li', 'table', 'form', 'header', 'footer', 'main', 'nav', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'])
    if (inline.has(parent.tagName.toLowerCase()) && block.has(el.tagName.toLowerCase())) return false
    return canShowChild(parent, el)
  }

  function nearEdge(rect, x, y) {
    const padX = Math.min(28, rect.width * 0.3)
    const padY = Math.min(28, rect.height * 0.3)
    const fromLeft = x - rect.left
    const fromRight = rect.right - x
    const fromTop = y - rect.top
    const fromBottom = rect.bottom - y
    const dx = Math.min(fromLeft, fromRight)
    const dy = Math.min(fromTop, fromBottom)
    if (dx > padX && dy > padY) return null
    if (dx <= dy) return fromLeft <= fromRight ? 'before-x' : 'after-x'
    return fromTop <= fromBottom ? 'before-y' : 'after-y'
  }

  function slotAround(el, parent, anchor, x, y, edge) {
    const axis = edge?.endsWith('x') ? 'row' : edge?.endsWith('y') ? 'column' : flowAxis(parent, siblingBoxes(parent, el))
    const rect = anchor.getBoundingClientRect()
    const lead = edge
      ? edge.startsWith('before')
      : (axis === 'row' ? x < rect.left + rect.width / 2 : y < rect.top + rect.height / 2)
    let before = lead ? anchor : nextElement(anchor, el)
    if (before === el) before = nextElement(el, el)
    return { parent, before, axis }
  }

  function slotInParent(el, parent, x, y) {
    if (!parent) return null
    const siblings = siblingBoxes(parent, el)
    if (!siblings.length) return { parent, before: null, axis: flowAxis(parent, siblings) }
    const axis = flowAxis(parent, siblings)
    let nearest = siblings[0]
    let nearestRect = nearest.getBoundingClientRect()
    let best = Infinity
    for (const node of siblings) {
      const rect = node.getBoundingClientRect()
      const dist = (rect.left + rect.width / 2 - x) ** 2 + (rect.top + rect.height / 2 - y) ** 2
      if (dist < best) {
        best = dist
        nearest = node
        nearestRect = rect
      }
    }
    const dx = x - (nearestRect.left + nearestRect.width / 2)
    const dy = y - (nearestRect.top + nearestRect.height / 2)
    const locked = parentDisplay(parent) === 'grid' || parent === document.body || parent === document.documentElement
    const cross = !locked && (axis === 'column'
      ? Math.abs(dx) > nearestRect.width * 0.28 && Math.abs(dx) > Math.abs(dy)
      : Math.abs(dy) > nearestRect.height * 0.28 && Math.abs(dy) > Math.abs(dx))
    const nextAxis = cross ? (axis === 'column' ? 'row' : 'column') : axis
    const lead = nextAxis === 'row' ? dx < 0 : dy < 0
    let before = lead ? nearest : nextElement(nearest, el)
    if (before === el) before = nextElement(el, el)
    return { parent, before, axis: nextAxis }
  }

  function nextElement(node, skip) {
    let cursor = node?.nextElementSibling || null
    while (cursor && cursor === skip) cursor = cursor.nextElementSibling
    return cursor
  }

  function parentDisplay(parent) {
    const session = state.sessions.get(selectorFor(parent))
    const edited = session?.edits.display?.to
    if (edited === 'grid' || edited === 'inline-grid') return 'grid'
    if (edited === 'flex' || edited === 'inline-flex') return 'flex'
    const display = getComputedStyle(parent).display
    if (display === 'grid' || display === 'inline-grid') return 'grid'
    if (display === 'flex' || display === 'inline-flex') return 'flex'
    return 'flow'
  }

  function flowAxis(parent, siblings) {
    const session = state.sessions.get(selectorFor(parent))
    const display = parentDisplay(parent)
    const direction = session?.edits['flex-direction']?.to || getComputedStyle(parent).flexDirection || 'row'
    if (display === 'flex') return direction.startsWith('column') ? 'column' : 'row'
    if (display === 'grid') return String(getComputedStyle(parent).gridAutoFlow || '').startsWith('column') ? 'column' : 'row'
    if (siblings.length < 2) return 'column'
    const a = siblings[0].getBoundingClientRect()
    const b = siblings[1].getBoundingClientRect()
    const dx = Math.abs(a.left + a.width / 2 - (b.left + b.width / 2))
    const dy = Math.abs(a.top + a.height / 2 - (b.top + b.height / 2))
    return dx > dy + 8 ? 'row' : 'column'
  }

  function placeDropLine(el, slot) {
    if (!slot) {
      dropLine.hidden = true
      return
    }
    const siblings = siblingBoxes(slot.parent, el)
    const anchor = slot.before?.isConnected ? slot.before : siblings[siblings.length - 1]
    if (!anchor) {
      const rect = slot.parent.getBoundingClientRect()
      if (rect.width < 1 && rect.height < 1) {
        dropLine.hidden = true
        return
      }
      dropLine.hidden = false
      dropLine.style.left = `${rect.left + 8}px`
      dropLine.style.top = `${rect.top + 8}px`
      dropLine.style.width = `${Math.max(rect.width - 16, 8)}px`
      dropLine.style.height = '3px'
      return
    }
    const rect = anchor.getBoundingClientRect()
    const after = slot.before !== anchor
    dropLine.hidden = false
    if (slot.axis === 'row') {
      const x = after ? rect.right : rect.left
      dropLine.style.left = `${x - 2}px`
      dropLine.style.top = `${rect.top}px`
      dropLine.style.width = '3px'
      dropLine.style.height = `${Math.max(rect.height, 8)}px`
      return
    }
    const y = after ? rect.bottom : rect.top
    dropLine.style.left = `${rect.left}px`
    dropLine.style.top = `${y - 2}px`
    dropLine.style.width = `${Math.max(rect.width, 8)}px`
    dropLine.style.height = '3px'
  }

  function applySlot(el, slot, origin) {
    if (origin?.homes?.size > 1) {
      applyGroup(slot, origin)
      return
    }
    if (!el?.isConnected || !slot.parent?.isConnected) return
    const current = flowAxis(slot.parent, siblingBoxes(slot.parent, el))
    const ref = slot.before && slot.before !== el && slot.before.parentElement === slot.parent ? slot.before : null
    const atHome = origin?.home && el.parentNode === origin.home.parent && el.nextSibling === origin.home.next
    if (atHome && slot.axis === current) return
    const captured = {
      parentSelector: selectorFor(slot.parent),
      beforeSelector: ref ? selectorFor(ref) : '',
    }
    if (slot.axis !== current) arrangeParent(slot.parent, slot.axis)
    moveToSlot(el, { parent: slot.parent, before: ref })
    const orderChanged = !(el.parentNode === origin?.home?.parent && el.nextSibling === origin?.home?.next)
    if (orderChanged) recordMove(el, slot.parent, el.nextElementSibling, captured, origin)
    if (!orderChanged && slot.axis === current) return
    persistDraft()
    updateDock()
    const movedParent = origin?.home?.parent && slot.parent !== origin.home.parent
    const placed = movedParent
      ? 'Блок перенесён в другой блок'
      : slot.axis !== current && slot.axis === 'row'
        ? 'Блоки стоят в ряд'
        : slot.axis !== current
          ? 'Блоки стоят в колонку'
          : 'Блок переставлен'
    setStatus(placed, 'ok')
  }

  function applyGroup(slot, origin) {
    const parent = slot.parent
    if (!parent?.isConnected) return
    const members = [...origin.homes.keys()].filter((node) => node.isConnected && node !== parent && !node.contains(parent))
    if (!members.length) return
    members.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    const current = flowAxis(parent, siblingBoxes(parent, members[0]))
    const unchanged = members.every((node) => {
      const home = origin.homes.get(node)
      return node.parentNode === home?.parent && node.nextSibling === home?.next && node.parentElement === parent
    })
    if (unchanged && slot.axis === current) return
    const ref = slot.before && !members.includes(slot.before) && slot.before.parentElement === parent ? slot.before : null
    if (slot.axis !== current) arrangeParent(parent, slot.axis)
    const parentSelector = selectorFor(parent)
    let anchor = ref
    for (const node of [...members].reverse()) {
      const beforeNode = anchor && anchor.parentElement === parent ? anchor : null
      const beforeSelector = beforeNode ? selectorFor(beforeNode) : ''
      parent.insertBefore(node, beforeNode)
      anchor = node
      recordMove(node, parent, node.nextElementSibling, { parentSelector, beforeSelector }, {
        home: origin.homes.get(node),
        fromSelector: origin.fromSelectors?.get(node) || '',
      })
    }
    persistDraft()
    updateDock()
    scheduleSync()
    setStatus('Блоки перенесены вместе', 'ok')
  }

  function moveToSlot(el, slot) {
    const ref = slot.before && slot.before !== el && slot.before.parentElement === slot.parent ? slot.before : null
    const same = el.parentElement === slot.parent && (ref ? el.nextElementSibling === ref : el === slot.parent.lastElementChild)
    if (same) return
    slot.parent.insertBefore(el, ref)
    scheduleSync()
  }

  function arrangeParent(parent, axis) {
    if (parent === document.body || parent === document.documentElement) return
    if (parentDisplay(parent) === 'grid') return
    const session = sessionFor(parent)
    session.scope = 'instance'
    const display = session.edits.display?.to || getComputedStyle(parent).display
    if (display !== 'flex' && display !== 'inline-flex') writeProp(session, 'display', 'flex', { quiet: true })
    const direction = session.edits['flex-direction']?.to || getComputedStyle(parent).flexDirection
    if (!String(direction).startsWith(axis)) writeProp(session, 'flex-direction', axis, { quiet: true })
    const selected = state.sessions.get(state.selectedKey)
    if (selected?.el === parent) renderFields(selected)
  }

  function recordMove(el, parent, before, captured, origin) {
    if (el.hasAttribute('data-rework-add')) {
      retargetAddition(el, parent)
      return
    }
    let move = state.moves.find((item) => item.el === el)
    if (!move) {
      move = {
        el,
        home: origin?.home || { parent, next: el.nextSibling },
        fromSelector: origin?.fromSelector || selectorFor(el),
        element: elementAnchor(el),
      }
      state.moves.push(move)
    }
    move.parentSelector = captured.parentSelector
    move.beforeSelector = captured.beforeSelector
    move.parent = elementAnchor(parent)
    move.before = before ? elementAnchor(before) : null
    move.place = before ? 'before' : 'end'
  }

  function retargetAddition(el, parent) {
    const item = state.additions.find((entry) => entry.id === el.getAttribute('data-rework-add'))
    if (!item) return
    const previous = el.previousElementSibling
    const anchor = previous && previous !== el ? previous : parent
    item.position = anchor === parent ? 'inside' : 'after'
    item.anchorSelector = selectorFor(anchor)
    item.anchor = elementAnchor(anchor)
  }

  function undoMoves() {
    for (const move of [...state.moves].reverse()) {
      if (!move.el?.isConnected || !move.home?.parent?.isConnected) continue
      const next = move.home.next?.parentNode === move.home.parent ? move.home.next : null
      move.home.parent.insertBefore(move.el, next)
    }
    state.moves = []
  }

  function isTyping() {
    const node = shadow.activeElement || document.activeElement
    if (!(node instanceof Element) || node === document.body || node === document.documentElement) return false
    return node.tagName === 'INPUT' || node.tagName === 'TEXTAREA' || node.isContentEditable
  }

  function nudgeSelected(event) {
    if (isTyping() || state.inline || drag?.active) return false
    const sessions = selectedSessions()
    if (!sessions.length) return false
    const step = event.shiftKey ? 8 : 1
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (!delta) return false
    for (const session of sessions) {
      const parts = session.edits.transform
        ? parseTransform(session.edits.transform.to)
        : { x: '0', y: '0', rotate: '0', scale: '1' }
      parts.x = String((Number.parseFloat(parts.x) || 0) + delta[0])
      parts.y = String((Number.parseFloat(parts.y) || 0) + delta[1])
      writeProp(session, 'transform', transformValue(parts), { solo: true, quiet: session.key !== state.selectedKey })
    }
    const primary = state.sessions.get(state.selectedKey)
    if (primary) renderFields(primary)
    updateDock()
    kickPreview()
    return true
  }

  function onClickToEdit(event) {
    if (!state.enabled || state.inspecting || state.inline || blockPageEvents || event.detail > 1) return
    if (event.composedPath().includes(host)) return
    const target = pageTarget(event.clientX, event.clientY)
    const session = state.sessions.get(state.selectedKey)
    if (!target || !session?.el?.isConnected) return
    if (target !== session.el && !session.el.contains(target)) return
    event.preventDefault()
    event.stopPropagation()
    beginInline(target)
  }

  function beginInline(el) {
    const session = sessionFor(el)
    const field = inlineField(el)
    if (!field) {
      if (state.selectedKey !== session.key) select(el)
      setStatus('У этого элемента нет текста', 'error')
      return
    }
    if (state.selectedKey !== session.key) select(el)
    inlineHold = true
    finishInline()
    inlineHold = false
    ensureContent(session)
    if (!(field.key in session.contentOriginal)) {
      session.contentOriginal[field.key] = field.value
      session.contentPaths[field.key] = field.path || []
    }
    state.inline = { key: field.key, sessionKey: session.key }
    inlineEditor.value = session.contentEdits[field.key]?.to ?? session.contentOriginal[field.key] ?? field.value
    inlineEditor.hidden = false
    placeInlineEditor(inlineHost(session, field.key) || el)
    inlineEditor.focus()
    const end = inlineEditor.value.length
    inlineEditor.setSelectionRange(end, end)
    state.inlineFrame = requestAnimationFrame(trackInline)
  }

  function inlineField(el) {
    const fields = contentFields(el)
    return fields.find((field) => field.kind === 'text')
      || fields.find((field) => field.key === 'value' || field.key === 'alt' || field.key === 'href')
      || null
  }

  function inlineHost(session, key) {
    const el = session?.el
    if (!el?.isConnected) return null
    if (key === 'value' || key === 'alt' || key === 'href') return el
    const path = session.contentPaths[key] || []
    return path.length ? nodeAt(el, path) || el : el
  }

  function placeInlineEditor(host) {
    if (!host?.isConnected) return
    const rect = host.getBoundingClientRect()
    const style = getComputedStyle(host)
    inlineEditor.style.left = `${rect.left}px`
    inlineEditor.style.top = `${rect.top}px`
    inlineEditor.style.width = `${Math.max(rect.width, 48)}px`
    inlineEditor.style.height = `${Math.max(rect.height, 28)}px`
    inlineEditor.style.font = style.font
    inlineEditor.style.fontSize = style.fontSize
    inlineEditor.style.fontWeight = style.fontWeight
    inlineEditor.style.fontFamily = style.fontFamily
    inlineEditor.style.lineHeight = style.lineHeight
    inlineEditor.style.letterSpacing = style.letterSpacing
    inlineEditor.style.textAlign = style.textAlign
    inlineEditor.style.color = style.color
    inlineEditor.style.padding = style.padding
    const background = style.backgroundColor
    inlineEditor.style.background = !background || background === 'rgba(0, 0, 0, 0)' ? 'rgba(255, 255, 255, 0.94)' : background
  }

  function trackInline() {
    if (!state.inline) return
    const session = state.sessions.get(state.inline.sessionKey)
    const host = inlineHost(session, state.inline.key)
    if (!host) {
      finishInline()
      return
    }
    placeInlineEditor(host)
    state.inlineFrame = requestAnimationFrame(trackInline)
  }

  function finishInline() {
    state.inline = null
    inlineEditor.hidden = true
    if (state.inlineFrame) cancelAnimationFrame(state.inlineFrame)
    state.inlineFrame = 0
  }

  inlineEditor.addEventListener('input', () => {
    const editing = state.inline
    if (!editing) return
    const session = state.sessions.get(editing.sessionKey)
    if (!session) return
    writeContent(session, editing.key, inlineEditor.value, { source: 'inline' })
    syncContentField(session, editing.key, inlineEditor.value)
  })
  inlineEditor.addEventListener('blur', () => {
    window.setTimeout(() => {
      if (inlineHold || shadow.activeElement === inlineEditor) return
      finishInline()
    }, 0)
  })

  function syncContentField(session, key, value) {
    const row = popoverBody.querySelector(`[data-prop="${CSS.escape(key)}"]`)
    if (!row) return
    const control = row.querySelector('.value')
    if (control && control.value !== value) control.value = value
    row.classList.toggle('is-dirty', Boolean(session.contentEdits[key]))
    const revert = row.querySelector('.revert')
    if (revert) revert.hidden = !session.contentEdits[key]
  }

  function selectionElements() {
    const elements = []
    for (const key of state.selectedKeys) {
      const el = state.sessions.get(key)?.el
      if (el?.isConnected) elements.push(el)
    }
    return elements
  }

  function selectedElementContaining(hit) {
    let found = null
    for (const el of selectionElements()) {
      if (hit === el || el.contains(hit)) {
        if (!found || found.contains(el)) found = el
      }
    }
    return found
  }

  function dragMembers(el) {
    const all = selectionElements()
    if (!all.includes(el) || all.length < 2) return [el]
    return all.filter((node) => !all.some((other) => other !== node && other.contains(node)))
  }

  function restoreHomes(current) {
    const homes = current.homes || new Map(current.el && current.home ? [[current.el, current.home]] : [])
    for (const [node, home] of [...homes.entries()].reverse()) {
      if (!node?.isConnected || !home?.parent?.isConnected) continue
      const next = home.next?.parentNode === home.parent ? home.next : null
      home.parent.insertBefore(node, next)
    }
  }

  function select(el, options = {}) {
    if (!el) return
    if (state.inline && !options.keepInline) finishInline()
    closeAddMenu()
    const session = sessionFor(el)
    if (options.toggle) {
      const rest = state.selectedKeys.filter((key) => key !== session.key && state.sessions.get(key)?.el?.isConnected)
      if (state.selectedKeys.includes(session.key)) {
        state.selectedKeys = rest
        state.selectedKey = rest.at(-1) || ''
        if (!state.selectedKey) {
          popover.hidden = true
          updateDock()
          scheduleSync()
          return
        }
        renderFields(state.sessions.get(state.selectedKey))
      } else {
        state.selectedKeys = [...rest, session.key]
        state.selectedKey = session.key
        renderFields(session)
        popover.hidden = false
      }
    } else {
      state.selectedKeys = [session.key]
      state.selectedKey = session.key
      renderFields(session)
      popover.hidden = false
    }
    if (state.selectedKeys.length > 1) {
      for (const key of state.selectedKeys) {
        const item = state.sessions.get(key)
        if (item) item.scope = 'instance'
      }
    }
    updateDock()
    scheduleSync()
    requestAnimationFrame(() => placePopover())
  }

  function addComponent(item) {
    if (!item.sample?.isConnected) {
      setStatus('Этот компонент уже не на странице', 'error')
      return
    }
    const selected = state.sessions.get(state.selectedKey)
    const selectedEl = selected?.el?.isConnected ? selected.el : null
    const selectionIsSource = !selectedEl || selectedEl === item.sample || item.sample.contains(selectedEl) || selectedEl.contains(item.sample)
    let anchor = selectionIsSource ? item.sample : selectedEl
    let position = state.addPlace === 'inside' ? 'inside' : 'after'
    if (selectionIsSource || anchor === document.body || anchor === document.documentElement) position = 'after'
    if (anchor === document.body || anchor === document.documentElement) anchor = item.sample
    if (position === 'inside' && !canContain(anchor)) {
      position = 'after'
      setStatus('Сюда нельзя вложить, компонент поставлен следом', 'warn')
    }
    const node = cloneClean(item.sample)
    const id = `rw${Date.now().toString(36)}`
    node.setAttribute('data-rework-add', id)
    const addition = {
      id,
      kind: 'component',
      component: item.name,
      file: item.file || '',
      position,
      anchorSelector: !selectionIsSource && selected?.selector ? selected.selector : selectorFor(anchor),
      tag: node.tagName.toLowerCase(),
      text: textSnippet(node),
      classes: [...node.classList].slice(0, 12),
      html: htmlSnippet(node),
      anchor: !selectionIsSource && selected ? anchorSnapshot(selected) : elementAnchor(anchor),
      node,
    }
    state.additions.push(addition)
    placeAddition(anchor, addition, { reveal: true })
    separateCopy(node, item.sample)
    select(node)
    kickPreview()
    updateDock()
    persistDraft()
    if (state.statusKind !== 'warn') {
      const placed = addition.position === 'inside' ? 'внутрь' : 'следом'
      setStatus(selectionIsSource ? `Новая копия «${item.name}» поставлена следом` : `«${item.name}» добавлен ${placed}`, 'ok')
    }
  }

  function elementAnchor(el) {
    const identity = identify(el)
    return {
      tag: identity.tag || '',
      id: identity.id || '',
      classes: identity.classes || [],
      text: identity.text || '',
      component: identity.component || '',
      framework: identity.framework || [],
    }
  }

  function findComponents() {
    try {
      const framework = [...collectReactComponents(), ...collectVueComponents()]
      const list = framework.length ? framework : collectClassComponents()
      return list
        .filter((item) => item.sample?.isConnected && item.name)
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru'))
        .slice(0, 36)
    } catch {
      return []
    }
  }

  function collectReactComponents() {
    const groups = new Map()
    for (const root of reactRootFibers()) {
      const stack = [root]
      const seen = new Set()
      let steps = 0
      while (stack.length && steps < 40000) {
        const fiber = stack.pop()
        if (!fiber || seen.has(fiber)) continue
        seen.add(fiber)
        steps += 1
        const name = componentLabel(fiber.type)
        const file = fiber._debugSource?.fileName || ''
        if (name && name.length > 1 && !SKIP_COMPONENTS.has(name)) {
          const sample = hostElement(fiber)
          if (sample instanceof Element && usableSample(sample)) {
            const key = `react:${name}:${file}`
            const group = groups.get(key) || { key, name, file, count: 0, sample }
            group.count += 1
            group.sample = preferSample(group.sample, sample)
            groups.set(key, group)
          }
        }
        if (fiber.child) stack.push(fiber.child)
        if (fiber.sibling) stack.push(fiber.sibling)
      }
    }
    return [...groups.values()]
  }

  function collectVueComponents() {
    const groups = new Map()
    if (!document.body) return []
    for (const node of document.body.querySelectorAll('*')) {
      const vue = node.__vueParentComponent
      const type = vue?.type
      const name = type?.name || type?.__name || ''
      if (!name || name.length < 2) continue
      const sample = vue.subTree?.el instanceof Element ? vue.subTree.el : vue.vnode?.el
      if (sample !== node || !usableSample(sample)) continue
      const file = type.__file || ''
      const key = `vue:${name}:${file}`
      const group = groups.get(key) || { key, name, file, count: 0, sample }
      group.count += 1
      group.sample = preferSample(group.sample, sample)
      groups.set(key, group)
    }
    return [...groups.values()]
  }

  function collectClassComponents() {
    const groups = new Map()
    if (!document.body) return []
    for (const el of document.body.querySelectorAll('*')) {
      if (!usableSample(el) || !el.classList.length) continue
      const classes = [...el.classList].filter((name) => name && !name.startsWith('rework')).slice(0, 4).sort()
      if (classes.length < 2) continue
      const parent = el.parentElement
      const parentKey = parent ? classKey(parent) : ''
      const key = `${el.tagName}:${classes.join('.')}`
      if (parentKey === key) continue
      const group = groups.get(key) || { key, name: classes[0], file: '', count: 0, sample: el }
      group.count += 1
      group.sample = preferSample(group.sample, el)
      groups.set(key, group)
    }
    return [...groups.values()].filter((item) => item.count > 1)
  }

  function classKey(el) {
    if (!(el instanceof Element) || !el.classList.length) return ''
    const classes = [...el.classList].filter((name) => name && !name.startsWith('rework')).slice(0, 4).sort()
    return classes.length ? `${el.tagName}:${classes.join('.')}` : ''
  }

  function reactRootFibers() {
    const roots = []
    const seen = new Set()
    const seeds = [document.getElementById('root'), document.getElementById('__next'), document.getElementById('app'), document.body, document.documentElement]
    for (const el of seeds) {
      if (!(el instanceof Element)) continue
      const key = fiberKey(el) || Object.keys(el).find((name) => name.startsWith('__reactContainer$')) || ''
      if (!key) continue
      let fiber = el[key]
      let guard = 0
      while (fiber?.return && guard < 80) {
        fiber = fiber.return
        guard += 1
      }
      if (fiber && !seen.has(fiber)) {
        seen.add(fiber)
        roots.push(fiber)
      }
    }
    if (roots.length || !document.body) return roots
    const any = document.body.querySelector('*')
    const key = any && fiberKey(any)
    if (!key) return roots
    let fiber = any[key]
    let guard = 0
    while (fiber?.return && guard < 400) {
      fiber = fiber.return
      guard += 1
    }
    if (fiber) roots.push(fiber)
    return roots
  }

  function componentLabel(type) {
    if (!type || typeof type === 'string') return ''
    if (typeof type === 'function') return type.displayName || type.name || ''
    if (typeof type.render === 'function') return type.displayName || type.render.displayName || type.render.name || ''
    if (typeof type.type === 'function') return type.displayName || type.type.displayName || type.type.name || ''
    return ''
  }

  function usableSample(el) {
    return el instanceof Element && el !== document.body && el !== document.documentElement && !isOwn(el) && el.getAttribute('data-rework') == null
  }

  function preferSample(current, next) {
    if (!current?.isConnected) return next
    const currentBox = current.getBoundingClientRect()
    const nextBox = next.getBoundingClientRect()
    const area = (box) => Math.max(0, box.width) * Math.max(0, box.height)
    const currentArea = area(currentBox)
    const nextArea = area(nextBox)
    if (currentArea < 64 && nextArea > currentArea) return next
    if (nextArea > window.innerWidth * window.innerHeight * 0.85) return current
    return current
  }

  function closePopover() {
    popover.hidden = true
    state.selectedKey = ''
    state.selectedKeys = []
    updateDock()
    scheduleSync()
  }

  function sessionFor(el) {
    const selector = selectorFor(el)
    let session = state.sessions.get(selector)
    if (!session) {
      session = {
        key: selector,
        el,
        selector,
        identity: identify(el),
        original: snapshot(el),
        edits: {},
        prior: {},
        priors: new WeakMap(),
        touched: new Set(),
        targets: null,
        matchList: null,
        scope: 'component',
        extras: [],
        contentOriginal: {},
        contentPaths: {},
        contentEdits: {},
        contentPrior: new WeakMap(),
        contentTouched: new Set(),
      }
      session.added = el.hasAttribute('data-rework-add')
      captureContent(session, el)
      state.sessions.set(selector, session)
    } else {
      session.el = el
      session.identity = identify(el)
      session.added = el.hasAttribute('data-rework-add')
      ensureContent(session)
      if (!Object.keys(session.contentEdits).length) captureContent(session, el)
    }
    return session
  }

  function ensureContent(session) {
    if (!session.contentOriginal) session.contentOriginal = {}
    if (!session.contentPaths) session.contentPaths = {}
    if (!session.contentEdits) session.contentEdits = {}
    if (!session.contentPrior) session.contentPrior = new WeakMap()
    if (!session.contentTouched) session.contentTouched = new Set()
  }

  function captureContent(session, el) {
    ensureContent(session)
    session.contentOriginal = {}
    session.contentPaths = {}
    for (const field of contentFields(el)) {
      session.contentOriginal[field.key] = field.value
      session.contentPaths[field.key] = field.path || []
    }
  }

  function contentFields(el) {
    if (!(el instanceof Element) || el === document.body || el === document.documentElement) return []
    const tag = el.tagName.toLowerCase()
    const fields = []
    const direct = directText(el)
    if (direct) {
      fields.push({ key: 'text', kind: 'text', path: [], label: 'Текст', value: direct })
    }
    if (tag === 'input' || tag === 'textarea') {
      fields.push({ key: 'value', kind: 'value', label: 'Значение', value: el.value || '' })
    }
    if (tag === 'input' || tag === 'textarea' || el.hasAttribute('placeholder')) {
      fields.push({ key: 'placeholder', kind: 'attr', label: 'Подсказка', value: el.getAttribute('placeholder') || '' })
    }
    if (tag === 'img' || el.hasAttribute('alt')) {
      fields.push({ key: 'alt', kind: 'attr', label: 'Описание', value: el.getAttribute('alt') || '' })
    }
    if (tag === 'img' || tag === 'video' || tag === 'audio' || tag === 'source' || el.hasAttribute('src')) {
      fields.push({ key: 'src', kind: 'attr', label: 'Источник', value: el.getAttribute('src') || '' })
    }
    if (tag === 'a' || tag === 'link' || el.hasAttribute('href')) {
      fields.push({ key: 'href', kind: 'attr', label: 'Ссылка', value: el.getAttribute('href') || '' })
    }
    if (el.hasAttribute('aria-label')) {
      fields.push({ key: 'aria-label', kind: 'attr', label: 'Подпись', value: el.getAttribute('aria-label') || '' })
    }
    if (el.hasAttribute('title')) {
      fields.push({ key: 'title', kind: 'attr', label: 'Заголовок', value: el.getAttribute('title') || '' })
    }
    return fields.filter((field, index, list) => list.findIndex((item) => item.key === field.key) === index)
  }

  function directText(el) {
    return cleanText([...el.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join(' '))
  }

  function cleanText(value) {
    return (value || '').replace(/\s+/g, ' ').trim().slice(0, 2000)
  }

  function snapshot(el) {
    const computed = getComputedStyle(el)
    const specified = specifiedLengths(el)
    const values = {}
    for (const prop of KNOWN) {
      const used = computed.getPropertyValue(prop).trim()
      values[prop] = LENGTH_PROPS.has(prop) ? (specified.get(prop) || roundPx(used)) : used
    }
    return values
  }

  function roundPx(value) {
    const number = Number.parseFloat(value)
    if (!Number.isFinite(number) || !String(value).endsWith('px')) return value
    if (Math.abs(number - Math.round(number)) < 0.05) return `${Math.round(number)}px`
    return `${Math.round(number * 10) / 10}px`
  }

  function specifiedLengths(el) {
    const winner = new Map()
    const consider = (prop, value, important, score, order) => {
      const shown = shownLength(value)
      if (!shown || !LENGTH_PROPS.has(prop)) return
      const previous = winner.get(prop)
      const rank = important ? 1 : 0
      if (!previous || rank > previous.rank || (rank === previous.rank && (score > previous.score || (score === previous.score && order >= previous.order)))) {
        winner.set(prop, { value: shown, rank, score, order })
      }
    }
    let order = 0
    const visit = (rules) => {
      for (const rule of rules) {
        if (rule.type === CSSRule.MEDIA_RULE) {
          if (rule.conditionText && window.matchMedia(rule.conditionText).matches) visit(rule.cssRules)
          continue
        }
        if (rule.type === CSSRule.SUPPORTS_RULE) {
          if (!rule.conditionText || CSS.supports(rule.conditionText)) visit(rule.cssRules)
          continue
        }
        if (rule.type !== CSSRule.STYLE_RULE || !rule.selectorText) continue
        let matched = false
        try {
          matched = el.matches(rule.selectorText)
        } catch {
          matched = false
        }
        if (!matched) continue
        order += 1
        const score = specificity(rule.selectorText)
        for (const prop of LENGTH_PROPS) {
          const value = rule.style.getPropertyValue(prop)
          if (!value) continue
          consider(prop, value, rule.style.getPropertyPriority(prop) === 'important', score, order)
        }
      }
    }
    for (const sheet of document.styleSheets) {
      try {
        visit(sheet.cssRules)
      } catch {
        continue
      }
    }
    order += 1
    for (const prop of LENGTH_PROPS) {
      const value = el.style.getPropertyValue(prop)
      if (!value) continue
      consider(prop, value, el.style.getPropertyPriority(prop) === 'important', 1_000_000, order)
    }
    return new Map([...winner].map(([prop, item]) => [prop, item.value]))
  }

  function shownLength(value) {
    const text = String(value || '').trim()
    if (!text || text.startsWith('var(')) return ''
    if (/^(auto|none|min-content|max-content|fit-content|inherit|initial|unset)$/i.test(text)) return text
    if (/(px|em|rem|%|vh|vw|vmin|vmax|ch|ex)\b/i.test(text) || /^calc\(/i.test(text)) return text
    return ''
  }

  function specificity(selector) {
    const text = selector.replace(/::?[a-z-]+(\([^)]*\))?/gi, '')
    const ids = text.match(/#[\w-]+/g)?.length || 0
    const classes = text.match(/\.[\w-]+|\[[^\]]+\]/g)?.length || 0
    const tags = text.match(/(^|[\s>+~])[a-z][\w-]*/gi)?.length || 0
    return ids * 100 + classes * 10 + tags
  }

  function selectorFor(el) {
    const parts = []
    let node = el
    while (node instanceof Element && node !== document.documentElement) {
      let part = node.tagName.toLowerCase()
      if (node.id) {
        parts.unshift(`#${CSS.escape(node.id)}`)
        break
      }
      const parent = node.parentElement
      if (parent) {
        const same = [...parent.children].filter((child) => child.tagName === node.tagName)
        if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`
      }
      for (const name of [...node.classList].slice(0, 2)) part += `.${CSS.escape(name)}`
      parts.unshift(part)
      node = node.parentElement
      if (parts.length >= 6) break
    }
    return parts.join(' > ')
  }

  function identify(el) {
    const framework = frameworkHints(el)
    return {
      tag: el.tagName.toLowerCase(),
      id: el.id || '',
      classes: [...el.classList].slice(0, 12),
      text: textSnippet(el),
      html: htmlSnippet(el),
      attributes: publicAttrs(el),
      framework,
      component: framework.find((item) => item.name)?.name || '',
    }
  }

  function textSnippet(el) {
    if (el === document.body || el === document.documentElement) return ''
    const raw = el.getAttribute('aria-label') || el.getAttribute('alt') || el.textContent || ''
    return raw.replace(/\s+/g, ' ').trim().slice(0, 140)
  }

  function htmlSnippet(el) {
    if (el === document.body || el === document.documentElement) return `<${el.tagName.toLowerCase()}>`
    const html = el.outerHTML || ''
    return html.length > 700 ? `${html.slice(0, 700)}…` : html
  }

  function publicAttrs(el) {
    const allow = new Set(['role', 'aria-label', 'type', 'name', 'href', 'src', 'placeholder'])
    const result = {}
    for (const attr of el.attributes) {
      if (allow.has(attr.name) || attr.name.startsWith('data-')) {
        result[attr.name] = attr.value.slice(0, 120)
      }
    }
    return result
  }

  function frameworkHints(el) {
    const hints = []
    try {
      hints.push(...reactHints(el), ...vueHints(el))
    } catch {
      return []
    }
    const seen = new Set()
    const unique = []
    for (const hint of hints) {
      const key = `${hint.framework}:${hint.name}:${hint.file}:${hint.line}`
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(hint)
      if (unique.length >= 6) break
    }
    return unique
  }

  function reactHints(el) {
    const key = Object.keys(el).find((name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'))
    if (!key) return []
    const hints = []
    let fiber = el[key]
    let guard = 0
    while (fiber && guard < 12) {
      guard += 1
      const type = fiber.type
      const name = !type || typeof type === 'string' ? '' : type.displayName || type.name || ''
      const source = fiber._debugSource
      if (name || source?.fileName) {
        hints.push({
          framework: 'react',
          name,
          file: source?.fileName || '',
          line: source?.lineNumber || null,
        })
      }
      fiber = fiber.return
    }
    return hints
  }

  function vueHints(el) {
    const hints = []
    let node = el
    let guard = 0
    while (node && guard < 6) {
      guard += 1
      const type = node.__vueParentComponent?.type
      if (type && (type.name || type.__name || type.__file)) {
        hints.push({
          framework: 'vue',
          name: type.name || type.__name || '',
          file: type.__file || '',
          line: null,
        })
      }
      node = node.parentElement
    }
    return hints
  }

  function renderFields(session) {
    closeChoice()
    const fileHint = session.identity.framework.find((item) => item.file)
    const fileText = fileHint ? [fileHint.file.split(/[/\\]/).pop(), fileHint.line].filter(Boolean).join(':') : ''
    const total = peerCount(session)
    const scope = session.scope === 'instance' ? 'instance' : 'component'
    const scopeText = scope === 'instance'
      ? (total > 1 ? `Только этот из ${total}` : 'Только этот')
      : (total > 1 ? countLabel(total) : '')
    const many = state.selectedKeys.length
    const title = many > 1 ? selectionTitle(many) : (session.identity.component || session.identity.tag || 'Элемент')
    const selectorText = many > 1 ? 'Правки применятся ко всем выделенным' : session.selector
    popoverHead.replaceChildren(
      h('span', { class: 'grip', title: 'Переместить панель' }),
      h('div', { class: 'popover-copy' }, [
        h('strong', { class: 'popover-title' }, [title]),
        h('code', { class: 'selector', title: selectorText }, [selectorText]),
        many > 1 ? '' : (scopeText ? h('span', { class: 'file' }, [scopeText]) : ''),
        many > 1 ? '' : (fileText ? h('span', { class: 'file' }, [fileText]) : ''),
      ].filter(Boolean)),
      h('button', { type: 'button', class: 'close', onclick: () => closePopover() }, ['Закрыть']),
    )

    const search = h('input', { type: 'search', spellcheck: 'false', autocomplete: 'off' })
    const empty = h('p', { class: 'empty', hidden: true }, ['Нет таких свойств'])
    const customInput = h('input', {
      type: 'text',
      spellcheck: 'false',
      autocomplete: 'off',
      placeholder: 'letter-spacing',
    })
    const customForm = h('form', { class: 'custom' }, [
      h('span', {}, ['Другое свойство']),
      h('div', { class: 'row' }, [
        customInput,
        h('button', { type: 'submit' }, ['Добавить']),
      ]),
    ])
    customForm.addEventListener('submit', (event) => {
      event.preventDefault()
      addCustom(session, customInput.value)
    })
    search.addEventListener('input', () => filterFields(search.value, empty))

    const extras = session.extras.filter((prop) => !KNOWN.has(prop))
    const extraGroup = extras.length ? group(session, 'Добавленные', extras.map((prop) => [prop, 'Своё'])) : null

    const scopeBar = h('div', { class: 'scope', role: 'radiogroup', 'aria-label': 'Куда применить правку' }, [
      scopeButton(session, 'instance', 'Элемент'),
      scopeButton(session, 'component', 'Компонент'),
    ])
    popoverBody.replaceChildren(...[
      scopeBar,
      contentGroup(session),
      sizeGroup(session),
      spacingGroup(session),
      group(session, 'Текст', TEXT),
      group(session, 'Цвет', FILL),
      gridLayoutGroup(session),
      moreGroup(session),
      extraGroup,
      h('label', { class: 'search' }, [h('span', {}, ['Поиск']), search]),
      empty,
      customForm,
    ].filter(Boolean))
  }

  function selectionToolbar() {
    const add = h('button', {
      type: 'button',
      class: 'tool is-single',
      'aria-expanded': 'false',
      'aria-haspopup': 'true',
      'aria-label': 'Добавить',
      title: 'Добавить',
      onclick: (event) => openCanvasPicker(event.currentTarget),
    }, [icon('plus')])
    return h('div', { class: 'box-toolbar' }, [
      h('b', { class: 'drag-hint' }, [dragGrip(), 'Тяните']),
      h('button', {
        type: 'button',
        class: 'tool',
        'aria-label': 'Удалить',
        title: 'Удалить',
        onclick: () => {
          const session = state.sessions.get(state.selectedKey)
          if (session) deleteSelected(session)
        },
      }, [icon('trash')]),
      h('button', {
        type: 'button',
        class: 'tool is-single',
        'aria-label': 'Дублировать',
        title: 'Дублировать',
        onclick: () => addElement('duplicate'),
      }, [icon('copy')]),
      add,
    ])
  }

  function openCanvasPicker(button) {
    const open = button.getAttribute('aria-expanded') === 'true'
    closeCanvasPicker()
    if (open) return
    const picker = componentPicker()
    picker.classList.add('is-floating')
    root.append(picker)
    const rect = button.getBoundingClientRect()
    const width = 260
    picker.style.left = `${Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))}px`
    picker.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - 280)}px`
    button.setAttribute('aria-expanded', 'true')
  }

  function closeCanvasPicker() {
    root.querySelector('.picker.is-floating')?.remove()
    selectedBox.querySelector('.tool[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false')
  }

  function componentPicker() {
    const found = findComponents()
    const search = h('input', {
      type: 'search',
      spellcheck: 'false',
      autocomplete: 'off',
      'aria-label': 'Поиск компонента',
    })
    const empty = h('p', { class: 'empty', hidden: found.length > 0 }, ['На странице не нашёл компонентов'])
    const list = h('div', { class: 'picker-list' })
    const rows = found.map((item) => {
      const file = item.file ? item.file.split(/[/\\]/).pop() : ''
      return h('button', {
        type: 'button',
        class: 'picker-row',
        'data-name': `${item.name} ${file}`.toLowerCase(),
        onclick: () => addComponent(item),
      }, [
        h('strong', {}, [item.name]),
        h('span', {}, [file ? `${file} · ${countLabel(item.count)}` : countLabel(item.count)]),
      ])
    })
    list.append(...rows)
    search.addEventListener('input', () => {
      const query = search.value.trim().toLowerCase()
      let visible = 0
      for (const row of rows) {
        const show = !query || (row.dataset.name || '').includes(query)
        row.hidden = !show
        if (show) visible += 1
      }
      empty.hidden = visible !== 0
      empty.textContent = query ? 'Нет таких компонентов' : 'На странице не нашёл компонентов'
    })
    return h('div', { class: 'picker' }, [
      h('label', { class: 'search' }, [h('span', {}, ['Компоненты']), search]),
      h('div', { class: 'add-place', role: 'radiogroup', 'aria-label': 'Куда поставить' }, [
        h('button', { type: 'button', role: 'radio', 'data-place': 'after', class: state.addPlace === 'inside' ? '' : 'is-on', 'aria-checked': state.addPlace === 'inside' ? 'false' : 'true', onclick: () => setAddPlace('after') }, ['После']),
        h('button', { type: 'button', role: 'radio', 'data-place': 'inside', class: state.addPlace === 'inside' ? 'is-on' : '', 'aria-checked': state.addPlace === 'inside' ? 'true' : 'false', onclick: () => setAddPlace('inside') }, ['Внутрь']),
      ]),
      list,
      empty,
      h('div', { class: 'picker-extra' }, [
        h('span', {}, ['Ещё']),
        h('button', { type: 'button', onclick: () => addElement('text') }, ['Текст']),
        h('button', { type: 'button', onclick: () => addElement('button') }, ['Кнопка']),
        h('button', { type: 'button', onclick: () => addElement('block') }, ['Блок']),
        h('button', { type: 'button', onclick: () => addElement('image') }, ['Картинка']),
      ]),
    ])
  }

  function deleteSelected(session) {
    const group = state.selectedKeys.length > 1 && state.selectedKeys.includes(session?.key)
      ? state.selectedKeys.map((key) => state.sessions.get(key)).filter(Boolean)
      : [session]
    let removed = 0
    for (const item of group) removed += removeSession(item) ? 1 : 0
    state.selectedKeys = state.selectedKeys.filter((key) => state.sessions.has(key) && !state.sessions.get(key)?.removed && state.sessions.get(key)?.el?.isConnected)
    state.selectedKey = state.selectedKeys.at(-1) || ''
    if (!state.selectedKey) popover.hidden = true
    else renderFields(state.sessions.get(state.selectedKey))
    kickPreview()
    updateDock()
    persistDraft()
    scheduleSync()
    if (removed) setStatus(removed > 1 ? 'Элементы удалены' : 'Элемент удалён', 'ok')
    else setStatus('Этот элемент нельзя удалить', 'error')
  }

  function removeSession(session) {
    const el = session?.el
    if (!el || el === document.body || el === document.documentElement) return false
    if (el.getAttribute('data-rework-add')) {
      const id = el.getAttribute('data-rework-add')
      el.remove()
      state.additions = state.additions.filter((item) => item.id !== id)
      state.sessions.delete(session.key)
      return true
    }
    session.removed = true
    session.removedPrior = {
      value: el.style.getPropertyValue('display'),
      priority: el.style.getPropertyPriority('display'),
    }
    el.style.setProperty('display', 'none', 'important')
    return true
  }

  function layoutGroups(session) {
    return [sizeGroup(session), spacingGroup(session)]
  }

  function sizeGroup(session) {
    return h('section', { class: 'group' }, [
      h('h2', { class: 'group-title' }, ['Размер']),
      pairRow(session, ['width', 'Ширина'], ['height', 'Высота']),
      pairRow(session, ['min-width', 'Мин. ширина'], ['max-width', 'Макс. ширина']),
      pairRow(session, ['min-height', 'Мин. высота'], ['max-height', 'Макс. высота']),
    ])
  }

  function spacingGroup(session) {
    return h('section', { class: 'group' }, [
      h('h2', { class: 'group-title' }, ['Отступы']),
      spacingControl(session, 'padding'),
      spacingControl(session, 'margin'),
    ])
  }

  function gridLayoutGroup(session) {
    const el = session.el
    if (!el?.isConnected) return null
    const display = getComputedStyle(el).display
    if (display !== 'grid' && display !== 'inline-grid') return null
    const style = getComputedStyle(el)
    const meta = h('span', { class: 'grid-meta' })
    return h('section', { class: 'group' }, [
      h('h2', { class: 'group-title' }, ['Раскладка']),
      h('div', { class: 'panel-grid' }, [
        trackControl(el, 'grid-template-columns', 'Колонки', trackCount(el, 'grid-template-columns', style), trackSizeValue(el, 'grid-template-columns', '1fr'), meta),
        trackControl(el, 'grid-template-rows', 'Ряды', trackCount(el, 'grid-template-rows', style), trackSizeValue(el, 'grid-template-rows', 'auto'), meta),
        gapControl(el, style),
      ]),
    ])
  }

  function moreGroup(session) {
    const body = h('div', { class: 'more-body', hidden: true }, [
      fieldRow(session, 'display', 'Тип'),
      directionRow(session),
      alignPad(session),
      fieldRow(session, 'flex-wrap', 'Перенос'),
      fieldRow(session, 'align-content', 'Ряды'),
      fieldRow(session, 'gap', 'Интервал'),
      fieldRow(session, 'overflow', 'Обрезка'),
      fieldRow(session, 'object-fit', 'Вписывание'),
      fieldRow(session, 'position', 'Позиция'),
      pairRow(session, ['left', 'Слева'], ['top', 'Сверху']),
      pairRow(session, ['right', 'Справа'], ['bottom', 'Снизу']),
      fieldRow(session, 'z-index', 'Слой'),
      ...APPEARANCE.map(([prop, label]) => fieldRow(session, prop, label)),
      ...STROKE.map(([prop, label]) => fieldRow(session, prop, label)),
      ...EFFECTS.map(([prop, label]) => fieldRow(session, prop, label)),
    ])
    const button = h('button', {
      type: 'button',
      class: 'more-toggle',
      'aria-expanded': 'false',
      onclick: () => {
        body.hidden = !body.hidden
        button.setAttribute('aria-expanded', body.hidden ? 'false' : 'true')
      },
    }, ['Ещё'])
    return h('section', { class: 'group more-group' }, [button, body])
  }

  function spacingControl(session, kind) {
    const label = kind === 'padding' ? 'Отступы' : 'Снаружи'
    const sides = ['top', 'right', 'bottom', 'left']
    const prop = (side) => `${kind}-${side}`
    const read = (side) => (session.edits[prop(side)]?.to ?? session.original[prop(side)] ?? '0px').trim() || '0px'
    const unitFor = (side) => unitFrom(session.edits[prop(side)]?.to || session.original[prop(side)] || '') || 'px'
    let expanded = read('left') !== read('right') || read('top') !== read('bottom')
    const controls = h('div', { class: 'spacing-controls' })
    const more = h('button', {
      type: 'button',
      class: 'spacing-more',
      title: 'По отдельности',
      'aria-label': 'Показать стороны отдельно',
      'aria-pressed': expanded ? 'true' : 'false',
    }, [spacingIcon('split')])
    const root = h('div', {
      class: 'spacing',
      'data-hay': kind === 'padding' ? 'padding отступы отступ' : 'margin снаружи внешние',
    }, [
      h('span', { class: 'field-label' }, [label]),
      h('div', { class: 'spacing-line' }, [controls, more]),
    ])
    const publish = (side, raw) => {
      writeProp(session, prop(side), withUnit(raw, `0${unitFor(side)}`, unitFor(side)))
      root.classList.toggle('is-dirty', sides.some((item) => session.edits[prop(item)]))
    }
    const field = (side, icon, title) => {
      const input = h('input', {
        class: 'value',
        type: 'text',
        inputmode: 'decimal',
        spellcheck: 'false',
        autocomplete: 'off',
        value: read(side),
        'aria-label': title,
      })
      input.value = read(side)
      input.addEventListener('input', () => publish(side, input.value))
      bindStepper(input, {
        prop: prop(side),
        unit: () => unitFor(side),
        commit: () => publish(side, input.value),
      })
      input.addEventListener('blur', () => {
        input.value = withUnit(input.value, `0${unitFor(side)}`, unitFor(side))
        publish(side, input.value)
      })
      return h('label', { class: 'spacing-field', title }, [spacingIcon(icon), input])
    }
    const linked = (axis, icon, title, a, b) => {
      const input = h('input', {
        class: 'value',
        type: 'text',
        inputmode: 'decimal',
        spellcheck: 'false',
        autocomplete: 'off',
        value: read(a),
        'aria-label': title,
      })
      input.value = read(a)
      const apply = () => {
        const value = withUnit(input.value, `0${unitFor(a)}`, unitFor(a))
        writeProp(session, prop(a), value)
        writeProp(session, prop(b), withUnit(input.value, `0${unitFor(b)}`, unitFor(b)))
        root.classList.toggle('is-dirty', sides.some((item) => session.edits[prop(item)]))
      }
      input.addEventListener('input', apply)
      bindStepper(input, {
        prop: prop(a),
        unit: () => unitFor(a),
        commit: apply,
      })
      input.addEventListener('blur', () => {
        input.value = withUnit(input.value, `0${unitFor(a)}`, unitFor(a))
        apply()
      })
      return h('label', { class: 'spacing-field', title }, [spacingIcon(icon), input])
    }
    const paint = () => {
      more.setAttribute('aria-pressed', expanded ? 'true' : 'false')
      controls.classList.toggle('is-split', expanded)
      controls.replaceChildren(...(expanded
        ? [
          field('top', 'top', 'Сверху'),
          field('right', 'right', 'Справа'),
          field('bottom', 'bottom', 'Снизу'),
          field('left', 'left', 'Слева'),
        ]
        : [
          linked('x', 'x', 'Слева и справа', 'left', 'right'),
          linked('y', 'y', 'Сверху и снизу', 'top', 'bottom'),
        ]))
    }
    more.addEventListener('click', () => {
      expanded = !expanded
      if (!expanded && (read('left') !== read('right') || read('top') !== read('bottom'))) {
        publish('right', read('left'))
        publish('bottom', read('top'))
      }
      paint()
    })
    paint()
    if (sides.some((item) => session.edits[prop(item)])) root.classList.add('is-dirty')
    return root
  }

  function spacingIcon(name) {
    const paths = {
      x: 'M5 3.5v9M11 3.5v9',
      y: 'M3.5 5h9M3.5 11h9',
      top: 'M3.5 4.5h9M6 8.5h4',
      right: 'M11.5 3.5v9M7.5 6v4',
      bottom: 'M3.5 11.5h9M6 7.5h4',
      left: 'M4.5 3.5v9M8.5 6v4',
      split: 'M4 4h2.2M4 4v2.2M12 4h-2.2M12 4v2.2M4 12h2.2M4 12v-2.2M12 12h-2.2M12 12v-2.2',
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 16 16')
    svg.setAttribute('width', '16')
    svg.setAttribute('height', '16')
    svg.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', paths[name] || '')
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', 'currentColor')
    path.setAttribute('stroke-width', '1.4')
    path.setAttribute('stroke-linecap', 'round')
    svg.append(path)
    return svg
  }

  function pairRow(session, left, right) {
    const a = fieldRow(session, left[0], left[1])
    const b = fieldRow(session, right[0], right[1])
    a.classList.add('is-pair')
    b.classList.add('is-pair')
    return h('div', { class: 'pair' }, [a, b])
  }

  function directionRow(session) {
    const current = axisValue(session.edits['flex-direction']?.to ?? session.original['flex-direction'] ?? '')
    return h('div', { class: 'segment', 'data-prop': 'flex-direction', 'data-hay': 'flex-direction направление' }, [
      h('span', { class: 'field-label' }, ['Направление']),
      h('div', { class: 'segment-set', role: 'radiogroup', 'aria-label': 'Направление' }, [
        segmentButton(session, 'flex-direction', 'row', 'В ряд', current === 'row'),
        segmentButton(session, 'flex-direction', 'column', 'В колонку', current === 'column'),
      ]),
    ])
  }

  function segmentButton(session, prop, value, label, on) {
    return h('button', {
      type: 'button',
      role: 'radio',
      class: on ? 'is-on' : '',
      'aria-checked': on ? 'true' : 'false',
      onclick: () => {
        writeProp(session, prop, value)
        renderFields(session)
      },
    }, [label])
  }

  function alignPad(session) {
    const justify = axisValue(session.edits['justify-content']?.to ?? session.original['justify-content'] ?? '')
    const align = axisValue(session.edits['align-items']?.to ?? session.original['align-items'] ?? '')
    const spots = ['flex-start', 'center', 'flex-end']
    const buttons = []
    for (const y of spots) {
      for (const x of spots) {
        const on = justify === x && align === y
        buttons.push(h('button', {
          type: 'button',
          class: on ? 'is-on' : '',
          'aria-label': `Выравнивание ${x} ${y}`,
          'aria-pressed': on ? 'true' : 'false',
          onclick: () => {
            writeProp(session, 'justify-content', x)
            writeProp(session, 'align-items', y)
            renderFields(session)
          },
        }))
      }
    }
    return h('div', { class: 'align', 'data-hay': 'justify-content align-items выравнивание' }, [
      h('span', { class: 'field-label' }, ['Выравнивание']),
      h('div', { class: 'align-pad', role: 'group', 'aria-label': 'Выравнивание' }, buttons),
    ])
  }

  function axisValue(value) {
    const text = normalize(String(value || ''))
    if (text === 'start' || text === 'flex-start' || text === 'left') return 'flex-start'
    if (text === 'end' || text === 'flex-end' || text === 'right') return 'flex-end'
    if (text === 'center') return 'center'
    if (text === 'row' || text === 'column') return text
    return text
  }

  function contentGroup(session) {
    ensureContent(session)
    if (!session.el) return null
    const rows = contentFields(session.el).map((field) => contentRow(session, field))
    if (!rows.length) return null
    return h('section', { class: 'group' }, [
      h('h2', { class: 'group-title' }, ['Содержимое']),
      ...rows,
    ])
  }

  function contentRow(session, field) {
    ensureContent(session)
    if (!(field.key in session.contentOriginal)) session.contentOriginal[field.key] = field.value
    session.contentPaths[field.key] = field.path || []
    const current = session.contentEdits[field.key]?.to ?? session.contentOriginal[field.key] ?? ''
    const control = field.kind === 'text'
      ? h('textarea', { class: 'value', rows: current.length > 80 ? '4' : '2', spellcheck: 'true', 'aria-label': field.label }, [])
      : h('input', { class: 'value', type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': field.label })
    control.value = current
    const revert = h('button', {
      type: 'button',
      class: 'revert',
      hidden: !session.contentEdits[field.key],
      onclick: () => {
        const original = session.contentOriginal[field.key] || ''
        control.value = original
        writeContent(session, field.key, original)
      },
    }, ['Сбросить'])
    const row = h('div', {
      class: session.contentEdits[field.key] ? 'field is-content is-dirty' : 'field is-content',
      'data-prop': field.key,
      'data-hay': `${field.key} ${field.label}`.toLowerCase(),
    }, [
      h('span', { class: 'field-top' }, [
        h('span', { class: 'field-label' }, [field.label]),
        revert,
      ]),
      control,
    ])
    const publish = () => {
      writeContent(session, field.key, control.value)
      row.classList.toggle('is-dirty', Boolean(session.contentEdits[field.key]))
      revert.hidden = !session.contentEdits[field.key]
    }
    control.addEventListener('input', publish)
    control.addEventListener('change', publish)
    return row
  }

  function writeContent(session, key, value, options = {}) {
    ensureContent(session)
    const original = session.contentOriginal[key] ?? ''
    if (value === original) {
      restoreContent(session, key)
      delete session.contentEdits[key]
      if (!options.quiet) {
        updateDock()
        persistDraft()
      }
      return
    }
    applyContent(session, key, value, true)
    session.contentEdits[key] = { from: original, to: value }
    if (!options.quiet) {
      updateDock()
      persistDraft()
      kickPreview()
    }
  }

  function applyContent(session, key, value, refresh) {
    ensureContent(session)
    const targets = targetsFor(session, Boolean(refresh))
    const next = new Set(targets)
    if (refresh) {
      for (const el of session.contentTouched) {
        if (next.has(el)) continue
        restoreContentOn(session, el, key)
      }
    }
    for (const el of targets) {
      session.contentTouched.add(el)
      rememberContent(session, el, key)
      writeContentOn(el, key, value, session.contentPaths[key] || [])
    }
  }

  function writeContentOn(el, key, value, path) {
    if (key === 'value' && 'value' in el) {
      el.value = value
      return
    }
    if (key === 'text' || key.startsWith('text:')) {
      const host = path.length ? nodeAt(el, path) : el
      if (!host) return
      const texts = [...host.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE)
      if (host.children.length) {
        if (texts.length) {
          texts[0].textContent = value
          for (const extra of texts.slice(1)) extra.textContent = ''
        } else {
          host.prepend(document.createTextNode(value))
        }
        return
      }
      host.textContent = value
      return
    }
    el.setAttribute(key, value)
  }

  function rememberContent(session, el, key) {
    let map = session.contentPrior.get(el)
    if (!map) {
      map = {}
      session.contentPrior.set(el, map)
    }
    if (key in map) return
    map[key] = readContentValue(el, key, session.contentPaths[key] || [])
  }

  function readContentValue(el, key, path) {
    if (key === 'value' && 'value' in el) return el.value || ''
    if (key === 'text' || key.startsWith('text:')) {
      const host = path.length ? nodeAt(el, path) : el
      return host ? host.textContent || '' : ''
    }
    return el.getAttribute(key) || ''
  }

  function restoreContent(session, key) {
    ensureContent(session)
    const nodes = session.contentTouched.size ? session.contentTouched : targetsFor(session, false)
    for (const el of nodes) restoreContentOn(session, el, key)
  }

  function restoreContentOn(session, el, key) {
    if (!el?.isConnected) return
    const prior = session.contentPrior.get(el)?.[key]
    writeContentOn(el, key, prior ?? session.contentOriginal[key] ?? '', session.contentPaths[key] || [])
  }

  function scopeButton(session, scope, label) {
    const on = (session.scope === 'instance' ? 'instance' : 'component') === scope
    return h('button', {
      type: 'button',
      class: on ? 'is-on' : '',
      role: 'radio',
      'aria-checked': on ? 'true' : 'false',
      onclick: () => setScope(session, scope),
    }, [label])
  }

  function setScope(session, scope) {
    const next = scope === 'instance' ? 'instance' : 'component'
    if ((session.scope || 'component') === next) return
    session.scope = next
    session.targets = null
    for (const [prop, edit] of Object.entries(session.edits)) {
      if (edit.preview) applyPreview(session, prop, edit.preview, true)
    }
    for (const [key, edit] of Object.entries(session.contentEdits || {})) {
      applyContent(session, key, edit.to, true)
    }
    renderFields(session)
    updateDock()
    persistDraft()
    kickPreview()
  }

  function group(session, title, props) {
    return h('section', { class: 'group' }, [
      h('h2', { class: 'group-title' }, [title]),
      ...props.map(([prop, label]) => fieldRow(session, prop, label)),
    ])
  }

  function closeChoice() {
    if (!openChoice) return
    openChoice.menu.remove()
    openChoice.button.setAttribute('aria-expanded', 'false')
    openChoice = null
  }

  function choiceField(session, prop, label) {
    const current = (session.edits[prop]?.to ?? session.original[prop] ?? '').trim()
    const known = SUGGESTIONS[prop]
    const options = current && !known.includes(current) ? [current, ...known] : known
    const button = h('button', {
      type: 'button',
      class: 'choice',
      'aria-expanded': 'false',
      'aria-haspopup': 'listbox',
      'aria-label': label,
    }, [h('span', {}, [current || '—']), h('i', { 'aria-hidden': 'true' }, ['▾'])])
    button.addEventListener('click', () => openChoiceMenu(button, options, current, (value) => {
      button.querySelector('span').textContent = value
      writeProp(session, prop, value)
    }))
    return propertyField(session, prop, label, button)
  }

  function openChoiceMenu(button, options, current, onPick) {
    if (openChoice?.button === button) {
      closeChoice()
      return
    }
    closeChoice()
    const menu = h('div', { class: 'choice-menu', role: 'listbox' }, options.map((value) => h('button', {
      type: 'button',
      role: 'option',
      class: value === current ? 'is-on' : '',
      'aria-selected': value === current ? 'true' : 'false',
      onclick: () => {
        onPick(value)
        closeChoice()
      },
    }, [value])))
    const rect = button.getBoundingClientRect()
    const width = Math.max(rect.width, 220)
    const left = Math.min(rect.left, window.innerWidth - width - 8)
    menu.style.left = `${Math.max(8, left)}px`
    menu.style.width = `${width}px`
    menu.style.visibility = 'hidden'
    root.append(menu)
    const height = Math.min(menu.offsetHeight, 240)
    const below = rect.bottom + 4
    const top = below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 4) : below
    menu.style.top = `${top}px`
    menu.style.visibility = ''
    button.setAttribute('aria-expanded', 'true')
    openChoice = { button, menu }
  }

  function shadowField(session, label) {
    const current = session.edits['box-shadow']?.to ?? session.original['box-shadow'] ?? 'none'
    const layers = splitList(current)
    const first = parseShadow(layers[0] || 'none')
    const rest = layers.slice(1)
    const parts = { ...first }
    const publish = () => writeProp(session, 'box-shadow', shadowValue(parts, rest))
    const colorInput = h('input', {
      class: 'value',
      type: 'text',
      spellcheck: 'false',
      autocomplete: 'off',
      value: parts.color,
      'aria-label': 'Цвет тени',
    })
    const swatch = h('input', {
      class: 'color',
      type: 'color',
      value: singleColor(parts.color) || '#000000',
      'aria-label': 'Палитра тени',
    })
    swatch.addEventListener('input', () => {
      parts.color = swatch.value
      colorInput.value = swatch.value
      publish()
    })
    colorInput.addEventListener('input', () => {
      parts.color = colorInput.value.trim() || 'rgba(0, 0, 0, 1)'
      const parsed = singleColor(parts.color)
      if (parsed) swatch.value = parsed
      publish()
    })
    const inset = h('button', {
      type: 'button',
      class: 'inset-toggle',
      'aria-pressed': parts.inset ? 'true' : 'false',
      onclick: () => {
        parts.inset = !parts.inset
        inset.setAttribute('aria-pressed', parts.inset ? 'true' : 'false')
        publish()
      },
    }, ['Внутри'])
    const grid = h('div', { class: 'params' }, [
      lengthParam('Сдвиг X', parts.x, (value) => { parts.x = value; publish() }),
      lengthParam('Сдвиг Y', parts.y, (value) => { parts.y = value; publish() }),
      lengthParam('Размытие', parts.blur, (value) => { parts.blur = value; publish() }),
      lengthParam('Размах', parts.spread, (value) => { parts.spread = value; publish() }),
      h('label', { class: 'param is-wide' }, [
        h('span', {}, ['Цвет']),
        h('span', { class: 'field-control' }, [swatch, colorInput]),
      ]),
      inset,
    ])
    return propertyField(session, 'box-shadow', label, grid, true)
  }

  function transformField(session, label) {
    const current = session.edits.transform?.to ?? session.original.transform ?? 'none'
    const parts = parseTransform(current)
    const publish = () => writeProp(session, 'transform', transformValue(parts))
    const grid = h('div', { class: 'params' }, [
      lengthParam('Сдвиг X', parts.x, (value) => { parts.x = value; publish() }),
      lengthParam('Сдвиг Y', parts.y, (value) => { parts.y = value; publish() }),
      plainParam('Поворот', parts.rotate, '0', (value) => { parts.rotate = value; publish() }, 'rotate'),
      plainParam('Масштаб', parts.scale, '1', (value) => { parts.scale = value; publish() }, 'scale'),
    ])
    return propertyField(session, 'transform', label, grid, true)
  }

  function filterField(session, prop, label) {
    const current = session.edits[prop]?.to ?? session.original[prop] ?? 'none'
    const parts = parseFilter(current)
    const publish = () => writeProp(session, prop, filterValue(parts))
    const grid = h('div', { class: 'params' }, [
      lengthParam('Размытие', parts.blur, (value) => { parts.blur = value; publish() }),
      plainParam('Яркость', parts.brightness, '1', (value) => { parts.brightness = value; publish() }, 'brightness'),
      plainParam('Контраст', parts.contrast, '1', (value) => { parts.contrast = value; publish() }, 'contrast'),
      plainParam('Насыщенность', parts.saturate, '1', (value) => { parts.saturate = value; publish() }, 'saturate'),
      plainParam('Серый', parts.grayscale, '0', (value) => { parts.grayscale = value; publish() }, 'grayscale'),
      plainParam('Оттенок', parts.hue, '0', (value) => { parts.hue = value; publish() }, 'hue'),
    ])
    return propertyField(session, prop, label, grid, true)
  }

  function propertyField(session, prop, label, control, stack) {
    const revert = h('button', {
      type: 'button',
      class: 'revert',
      hidden: !session.edits[prop],
      onclick: () => {
        writeProp(session, prop, session.original[prop] || '')
        renderFields(session)
      },
    }, ['Сбросить'])
    const warn = h('p', { class: 'warn', hidden: !session.edits[prop]?.unchanged }, ['Превью не изменилось. В запрос всё равно попадёт.'])
    return h('div', {
      class: session.edits[prop] ? `field${stack ? ' is-stack' : ''} is-dirty` : `field${stack ? ' is-stack' : ''}`,
      'data-prop': prop,
      'data-hay': `${prop} ${label}`.toLowerCase(),
    }, [
      h('span', { class: 'field-top' }, [
        h('span', { class: 'field-label', title: prop }, [label]),
        revert,
      ]),
      control,
      warn,
    ])
  }

  function lengthParam(label, value, onValue) {
    return paramControl(label, withUnit(value, '0px'), onValue, (raw) => withUnit(raw, '0px'), 'length')
  }

  function plainParam(label, value, fallback, onValue, prop) {
    return paramControl(label, value, onValue, (raw) => raw.trim() || fallback, prop || '')
  }

  function paramControl(label, value, onValue, normalizeValue, prop) {
    const input = h('input', {
      class: 'value',
      type: 'text',
      spellcheck: 'false',
      autocomplete: 'off',
      value,
      'aria-label': label,
    })
    const publish = () => onValue(normalizeValue(input.value))
    input.addEventListener('input', publish)
    bindStepper(input, {
      prop,
      unit: () => unitFrom(normalizeValue(input.value)),
      commit: publish,
    })
    input.addEventListener('blur', () => {
      input.value = normalizeValue(input.value)
      publish()
    })
    return h('label', { class: 'param' }, [h('span', {}, [label]), input])
  }

  function withUnit(value, fallback, unit = 'px') {
    const text = String(value ?? '').trim()
    if (!text) return fallback
    if (/^-?\d+(?:\.\d+)?$/.test(text)) return `${text}${unit || 'px'}`
    return text
  }

  function bareLength(value) {
    return String(value ?? '').replace(/px$/i, '')
  }

  function splitList(value) {
    const text = String(value || '').trim()
    if (!text || text === 'none') return []
    const parts = []
    let current = ''
    let depth = 0
    for (const char of text) {
      if (char === '(') depth += 1
      if (char === ')') depth = Math.max(0, depth - 1)
      if (char === ',' && depth === 0) {
        if (current.trim()) parts.push(current.trim())
        current = ''
        continue
      }
      current += char
    }
    if (current.trim()) parts.push(current.trim())
    return parts
  }

  function parseShadow(layer) {
    const inset = /\binset\b/i.test(layer)
    let text = layer.replace(/\binset\b/ig, ' ').replace(/\s+/g, ' ').trim()
    const found = text.match(/rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-f]{3,8}/i)
    const color = found ? found[0] : 'rgba(0, 0, 0, 0.25)'
    if (found) text = text.replace(found[0], ' ').replace(/\s+/g, ' ').trim()
    const lengths = text.split(' ').filter(Boolean)
    return {
      inset,
      x: lengths[0] || '0px',
      y: lengths[1] || '0px',
      blur: lengths[2] || '0px',
      spread: lengths[3] || '0px',
      color,
    }
  }

  function shadowValue(parts, rest) {
    const colorless = !parts.color || parts.color.replace(/\s/g, '') === 'rgba(0,0,0,0.25)'
    const empty = !parts.inset && colorless && ['x', 'y', 'blur', 'spread'].every((key) => isZero(parts[key]))
    if (empty && !rest.length) return 'none'
    const layer = `${parts.inset ? 'inset ' : ''}${withUnit(parts.x)} ${withUnit(parts.y)} ${withUnit(parts.blur)} ${withUnit(parts.spread)} ${parts.color || 'rgba(0, 0, 0, 0.25)'}`
    return [layer, ...rest].filter(Boolean).join(', ')
  }

  function parseTransform(value) {
    const text = String(value || '').trim()
    const matrix = text.match(/matrix\(\s*([^)]+)\)/)
    if (matrix) {
      const [a, b, , , tx, ty] = matrix[1].split(',').map((item) => Number.parseFloat(item))
      const scale = Math.sqrt((a || 0) ** 2 + (b || 0) ** 2) || 1
      const rotate = Math.round(Math.atan2(b || 0, a || 1) * 180 / Math.PI)
      return { x: String(Math.round(tx || 0)), y: String(Math.round(ty || 0)), rotate: String(rotate), scale: String(Math.round(scale * 100) / 100) }
    }
    const shift = text.match(/translate\(\s*([^,)]+)(?:,\s*([^)]+))?\)/)
    const turn = text.match(/rotate\(\s*(-?[\d.]+)/)
    const size = text.match(/scale\(\s*([\d.]+)/)
    return {
      x: shift?.[1] || '0',
      y: shift?.[2] || '0',
      rotate: turn?.[1] || '0',
      scale: size?.[1] || '1',
    }
  }

  function transformValue(parts) {
    const x = withUnit(parts.x)
    const y = withUnit(parts.y)
    const rotate = parts.rotate.trim() || '0'
    const scale = parts.scale.trim() || '1'
    if (isZero(x) && isZero(y) && isZero(rotate) && Number(scale) === 1) return 'none'
    return `translate(${x}, ${y}) rotate(${rotate}deg) scale(${scale})`
  }

  function parseFilter(value) {
    const read = (name, fallback) => {
      const match = String(value || '').match(new RegExp(`${name}\\(\\s*([^)]+)\\)`, 'i'))
      return match ? match[1].replace(/deg$/i, '').replace(/px$/i, '') : fallback
    }
    return {
      blur: read('blur', '0'),
      brightness: read('brightness', '1'),
      contrast: read('contrast', '1'),
      saturate: read('saturate', '1'),
      grayscale: read('grayscale', '0'),
      hue: read('hue-rotate', '0'),
    }
  }

  function filterValue(parts) {
    const bits = []
    if (!isZero(parts.blur)) bits.push(`blur(${withUnit(parts.blur)})`)
    if (Number(parts.brightness) !== 1) bits.push(`brightness(${parts.brightness || 1})`)
    if (Number(parts.contrast) !== 1) bits.push(`contrast(${parts.contrast || 1})`)
    if (Number(parts.saturate) !== 1) bits.push(`saturate(${parts.saturate || 1})`)
    if (!isZero(parts.grayscale)) bits.push(`grayscale(${parts.grayscale})`)
    if (!isZero(parts.hue)) bits.push(`hue-rotate(${parts.hue || 0}deg)`)
    return bits.length ? bits.join(' ') : 'none'
  }

  function isZero(value) {
    const text = String(value ?? '').trim().toLowerCase()
    return text === '' || text === '0' || text === '0px' || text === '0deg'
  }

  function fieldRow(session, prop, label) {
    if (prop === 'box-shadow') return shadowField(session, label)
    if (prop === 'transform') return transformField(session, label)
    if (prop === 'filter' || prop === 'backdrop-filter') return filterField(session, prop, label)
    if (SUGGESTIONS[prop]) return choiceField(session, prop, label)
    const current = session.edits[prop]?.to ?? session.original[prop] ?? ''
    const input = h('input', {
      class: 'value',
      type: 'text',
      spellcheck: 'false',
      autocomplete: 'off',
      value: current,
      'aria-label': `${prop}, ${label}`,
    })
    const control = [input]
    if (COLOR_PROPS.has(prop)) {
      const color = h('input', { class: 'color', type: 'color', value: singleColor(current) || '#000000', 'aria-label': `${prop} палитра` })
      color.addEventListener('input', () => {
        input.value = color.value
        input.dispatchEvent(new Event('input'))
      })
      control.unshift(color)
    }
    const revert = h('button', {
      type: 'button',
      class: 'revert',
      hidden: !session.edits[prop],
      onclick: () => {
        const original = session.original[prop] || ''
        input.value = original
        writeProp(session, prop, original)
        const color = field.querySelector('.color')
        if (color) color.value = singleColor(original) || '#000000'
      },
    }, ['Сбросить'])
    const warn = h('p', { class: 'warn', hidden: !session.edits[prop]?.unchanged }, ['Превью не изменилось. В запрос всё равно попадёт.'])
    const field = h('div', {
      class: session.edits[prop] ? 'field is-dirty' : 'field',
      'data-prop': prop,
      'data-hay': `${prop} ${label}`.toLowerCase(),
    }, [
      h('span', { class: 'field-top' }, [
        h('span', { class: 'field-label', title: prop }, [label]),
        revert,
      ]),
      h('span', { class: 'field-control' }, control),
      warn,
    ])
    const publish = () => {
      const unchanged = writeProp(session, prop, input.value)
      const color = field.querySelector('.color')
      const parsed = singleColor(input.value)
      if (color && parsed) color.value = parsed
      warn.hidden = !unchanged || !session.edits[prop]
    }
    input.addEventListener('input', publish)
    input.addEventListener('change', publish)
    if (STEPPED.has(prop)) {
      bindStepper(input, {
        prop,
        unit: () => unitFrom(input.value) || unitFrom(session.edits[prop]?.to || session.original[prop] || '') || (prop === 'line-height' || prop === 'opacity' || prop === 'z-index' ? '' : 'px'),
        commit: publish,
      })
    }
    input.addEventListener('blur', () => {
      publish()
      const committed = session.edits[prop]?.to
      if (committed) {
        input.value = committed
        return
      }
      const formatted = coerceLength(prop, input.value.trim(), session.original[prop] || '')
      if (formatted && formatted !== input.value.trim()) input.value = formatted
    })
    return field
  }

  function filterFields(query, empty) {
    const needle = query.trim().toLowerCase()
    for (const field of popoverBody.querySelectorAll('[data-hay]')) {
      field.hidden = Boolean(needle) && !field.dataset.hay.includes(needle)
    }
    for (const pair of popoverBody.querySelectorAll('.pair')) {
      pair.hidden = [...pair.children].every((child) => child.hidden)
    }
    for (const section of popoverBody.querySelectorAll('.group')) {
      section.hidden = ![...section.querySelectorAll('[data-hay]')].some((field) => !field.hidden)
    }
    for (const body of popoverBody.querySelectorAll('.more-body')) {
      const hit = Boolean(needle) && [...body.querySelectorAll('[data-hay]')].some((field) => !field.hidden)
      if (hit) body.hidden = false
    }
    empty.hidden = Boolean(popoverBody.querySelector('.group:not([hidden])'))
  }

  function addCustom(session, raw) {
    const prop = raw.trim().toLowerCase()
    if (!/^[a-z-]{2,60}$/.test(prop)) {
      setStatus('Имя свойства: латиница и дефисы, например letter-spacing', 'error')
      return
    }
    if (!KNOWN.has(prop) && !session.extras.includes(prop)) session.extras.push(prop)
    if (!(prop in session.original) && session.el?.isConnected) {
      session.original[prop] = getComputedStyle(session.el).getPropertyValue(prop).trim()
    }
    renderFields(session)
    popoverBody.querySelector(`[data-prop="${CSS.escape(prop)}"] .value`)?.focus()
  }

  function writeProp(session, prop, value, options = {}) {
    const typed = value.trim()
    const original = session.original[prop] ?? ''
    const preview = coerceLength(prop, typed, session.edits[prop]?.to || original)
    const same = !typed || normalize(preview) === normalize(original) || normalize(typed) === normalize(original)
    if (same) {
      if (session.el?.isConnected) restoreProp(session, prop)
      delete session.edits[prop]
      if (!options.quiet && !options.solo) fanOutProp(session, prop, value)
      if (!options.quiet) afterEdit(session, prop)
      return false
    }
    if (!canApply(prop, preview)) {
      if (session.edits[prop]?.preview) applyPreview(session, prop, session.edits[prop].preview, false)
      if (!options.quiet) afterEdit(session, prop)
      return true
    }
    applyPreview(session, prop, preview, true)
    let unchanged = false
    if (session.el?.isConnected) {
      const computed = getComputedStyle(session.el).getPropertyValue(prop).trim()
      unchanged = normalize(computed) === normalize(original)
    }
    session.edits[prop] = { from: original, to: preview, preview, unchanged }
    if (!options.quiet && !options.solo) fanOutProp(session, prop, value)
    if (!options.quiet) {
      afterEdit(session, prop)
      kickPreview()
    }
    return unchanged
  }

  function selectedSessions() {
    const sessions = []
    for (const key of state.selectedKeys) {
      const session = state.sessions.get(key)
      if (session?.el?.isConnected) sessions.push(session)
    }
    if (!sessions.length) {
      const primary = state.sessions.get(state.selectedKey)
      if (primary?.el?.isConnected) sessions.push(primary)
    }
    return sessions
  }

  function selectionTitle(count) {
    const mod10 = count % 10
    const mod100 = count % 100
    let word = 'элементов'
    if (mod100 < 11 || mod100 > 14) {
      if (mod10 === 1) word = 'элемент'
      else if (mod10 >= 2 && mod10 <= 4) word = 'элемента'
    }
    return `${count} ${word}`
  }

  function fanOutProp(session, prop, value) {
    const group = selectedSessions()
    if (group.length < 2 || !group.includes(session)) return
    for (const other of group) {
      if (other === session) continue
      writeProp(other, prop, value, { solo: true, quiet: true })
    }
  }

  const STEPPED = new Set([...LENGTH_PROPS, 'line-height', 'opacity', 'z-index'])

  function unitFrom(value) {
    const token = String(value ?? '').trim().split(/\s+/)[0] || ''
    const match = token.match(/^-?\d+(?:\.\d+)?([a-z%]*)$/i)
    return match ? match[1] : ''
  }

  function roundStep(value, step) {
    const digits = step < 1 ? (String(step).split('.')[1] || '').length : 0
    const factor = 10 ** digits
    return Math.round(value * factor) / factor
  }

  function measureStep(prop, unit, number, shift) {
    if (prop === 'opacity') return shift ? 0.1 : 0.05
    if (prop === 'scale' || prop === 'brightness' || prop === 'contrast' || prop === 'saturate' || prop === 'grayscale') return shift ? 0.5 : 0.1
    if (prop === 'rotate' || prop === 'hue') return shift ? 15 : 1
    if (prop === 'z-index') return shift ? 10 : 1
    if (unit === 'em' || unit === 'rem' || unit === 'vh' || unit === 'vw' || unit === 'ch' || unit === 'ex') return shift ? 1 : 0.1
    if (!unit) return shift ? 1 : 0.1
    return shift ? 10 : 1
  }

  function stepMeasure(text, direction, shift, fallbackUnit, prop) {
    const source = String(text ?? '').trim()
    const tokens = source ? source.split(/\s+/) : ['0']
    const next = tokens.map((token) => {
      const match = token.match(/^(-?\d+(?:\.\d+)?)([a-z%]*)$/i)
      if (!match) return null
      const number = Number.parseFloat(match[1])
      const unit = match[2] || fallbackUnit || ''
      const step = measureStep(prop, unit, number, shift)
      return `${roundStep(number + direction * step, step)}${unit}`
    })
    if (next.some((item) => item == null)) return ''
    return next.join(' ')
  }

  function bindStepper(input, details) {
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      const next = stepMeasure(input.value, event.key === 'ArrowUp' ? 1 : -1, event.shiftKey, details.unit(), details.prop || '')
      if (!next) return
      event.preventDefault()
      event.stopPropagation()
      input.value = next
      details.commit()
    })
  }

  function coerceLength(prop, value, previous) {
    if (!LENGTH_PROPS.has(prop) && prop !== 'line-height') return value
    const preferred = unitFrom(previous)
    const unit = preferred || (prop === 'line-height' ? '' : 'px')
    const parts = String(value ?? '').trim().split(/\s+/).filter(Boolean)
    if (!parts.length || parts.some((part) => !/^-?\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|ch|ex)?$/i.test(part) && part !== 'auto' && part !== 'none')) {
      return value
    }
    return parts.map((part) => /^-?\d+(?:\.\d+)?$/.test(part) ? `${part}${unit}` : part).join(' ')
  }

  function canApply(prop, value) {
    if (prop.startsWith('--')) return true
    try {
      return CSS.supports(prop, value)
    } catch {
      return false
    }
  }

  function applyPreview(session, prop, value, refresh) {
    if (!value) return
    ensureTrack(session)
    const targets = targetsFor(session, refresh)
    const next = new Set(targets)
    if (refresh) {
      for (const el of session.touched) {
        if (next.has(el)) continue
        restoreOn(el, session.priors.get(el)?.[prop], prop)
      }
    }
    for (const el of targets) {
      session.touched.add(el)
      rememberPrior(session, el, prop)
      el.style.setProperty(prop, value, 'important')
    }
  }

  function ensureTrack(session) {
    if (!session.priors) session.priors = new WeakMap()
    if (!session.touched) session.touched = new Set()
  }

  function targetsFor(session, refresh) {
    ensureTrack(session)
    if (session.scope === 'instance') {
      const el = connectedElement(session)
      session.targets = el ? [el] : []
      return session.targets
    }
    const matches = componentMatches(session, refresh)
    session.targets = matches
    return matches
  }

  function componentMatches(session, refresh) {
    if (!refresh && session.matchList?.length && session.matchList.every((node) => node.isConnected)) return session.matchList
    const el = connectedElement(session)
    session.matchList = el ? collectTargets(el) : []
    return session.matchList
  }

  function peerCount(session) {
    return componentMatches(session, false).length || 1
  }

  function collectTargets(el) {
    try {
      const component = uniqueElements([...reactTargets(el), ...vueTargets(el)])
      if (component.length > 1) return capTargets(el, component)
      const classes = classTargets(el)
      if (classes.length > 1) return capTargets(el, classes)
      if (component.length) return component
    } catch {
      return [el]
    }
    return [el]
  }

  function capTargets(el, list) {
    const unique = uniqueElements(list.includes(el) ? list : [el, ...list])
    if (unique.length <= 200) return unique
    return [el, ...unique.filter((node) => node !== el)].slice(0, 200)
  }

  function uniqueElements(list) {
    const seen = new Set()
    const result = []
    for (const node of list) {
      if (!(node instanceof Element) || seen.has(node) || node === host || host.contains(node)) continue
      seen.add(node)
      result.push(node)
    }
    return result
  }

  function reactTargets(el) {
    const fiber = componentFiber(el)
    if (!fiber?.type) return []
    const path = fiberPath(fiber, el)
    if (!path) return []
    let top = fiber
    let guard = 0
    while (top.return && guard < 400) {
      top = top.return
      guard += 1
    }
    const found = []
    const stack = [top]
    const seen = new Set()
    let steps = 0
    while (stack.length && steps < 30000) {
      const current = stack.pop()
      if (!current || seen.has(current)) continue
      seen.add(current)
      steps += 1
      if (current.type === fiber.type) {
        const match = fiberAt(current, path)
        if (match) found.push(match)
      }
      if (current.child) stack.push(current.child)
      if (current.sibling) stack.push(current.sibling)
    }
    return found
  }

  function fiberPath(component, el) {
    const key = fiberKey(el)
    if (!key) return null
    let fiber = el[key]
    const path = []
    let guard = 0
    while (fiber && fiber !== component && guard < 50) {
      const parent = fiber.return
      if (!parent) return null
      let index = 0
      let sibling = parent.child
      while (sibling && sibling !== fiber && index < 40) {
        sibling = sibling.sibling
        index += 1
      }
      if (sibling !== fiber) return null
      path.unshift(index)
      fiber = parent
      guard += 1
    }
    return fiber === component ? path : null
  }

  function fiberAt(fiber, path) {
    let node = fiber
    for (const index of path) {
      let child = node?.child
      let cursor = 0
      while (child && cursor < index) {
        child = child.sibling
        cursor += 1
      }
      if (!child) return null
      node = child
    }
    if (node?.stateNode instanceof Element) return node.stateNode
    return node ? hostElement(node) : null
  }

  function componentFiber(el) {
    const key = fiberKey(el)
    if (!key) return null
    let fiber = el[key]
    let guard = 0
    let forward = null
    while (fiber && guard < 40) {
      guard += 1
      const type = fiber.type
      if (typeof type === 'function') return fiber
      if (!forward && type && typeof type === 'object' && typeof type.render === 'function') forward = fiber
      fiber = fiber.return
    }
    return forward
  }

  function fiberKey(el) {
    if (!el) return ''
    return Object.keys(el).find((name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$')) || ''
  }

  function hostElement(fiber) {
    const queue = []
    if (fiber.child) queue.push(fiber.child)
    const seen = new Set()
    let guard = 0
    while (queue.length && guard < 80) {
      const current = queue.shift()
      if (!current || seen.has(current)) continue
      seen.add(current)
      guard += 1
      if (current.stateNode instanceof Element) return current.stateNode
      if (current.child) queue.push(current.child)
      if (current.sibling) queue.push(current.sibling)
    }
    return fiber.stateNode instanceof Element ? fiber.stateNode : null
  }

  function vueTargets(el) {
    const match = vueInstance(el)
    if (!match) return []
    const path = indexPath(match.root, el)
    if (!path || !document.body) return []
    const found = []
    for (const node of document.body.querySelectorAll('*')) {
      const vue = node.__vueParentComponent
      if (!vue || vue.type !== match.type) continue
      const root = vue.subTree?.el instanceof Element ? vue.subTree.el : vue.vnode?.el
      if (root !== node) continue
      const hit = nodeAt(root, path)
      if (hit) found.push(hit)
    }
    return found
  }

  function vueInstance(el) {
    let node = el
    let guard = 0
    while (node && guard < 8) {
      guard += 1
      const vue = node.__vueParentComponent
      const type = vue?.type
      if (type && (type.name || type.__name || type.__file)) {
        const root = vue.subTree?.el instanceof Element ? vue.subTree.el : (vue.vnode?.el instanceof Element ? vue.vnode.el : null)
        if (root && (root === el || root.contains(el))) return { type, root }
      }
      node = node.parentElement
    }
    return null
  }

  function classTargets(el) {
    const classes = [...el.classList]
    if (!classes.length) return []
    const selector = `${el.tagName.toLowerCase()}${classes.map((name) => `.${CSS.escape(name)}`).join('')}`
    try {
      return [...document.querySelectorAll(selector)]
    } catch {
      return []
    }
  }

  function indexPath(root, el) {
    if (root === el) return []
    if (!root.contains(el)) return null
    const path = []
    let node = el
    while (node && node !== root) {
      const parent = node.parentElement
      if (!parent) return null
      path.unshift([...parent.children].indexOf(node))
      node = parent
    }
    return node === root ? path : null
  }

  function nodeAt(root, path) {
    let node = root
    for (const index of path) {
      node = node?.children?.[index]
      if (!node) return null
    }
    return node
  }

  function countLabel(count) {
    const mod10 = count % 10
    const mod100 = count % 100
    let word = 'элементов'
    if (mod100 < 11 || mod100 > 14) {
      if (mod10 === 1) word = 'элемент'
      else if (mod10 >= 2 && mod10 <= 4) word = 'элемента'
    }
    return `${count} ${word} на странице`
  }

  function connectedElement(session) {
    if (session.el?.isConnected) return session.el
    if (session.added || session.el?.hasAttribute?.('data-rework-add')) return session.el
    if (!session.selector) return null
    try {
      const found = document.querySelector(session.selector)
      if (found instanceof Element) session.el = found
      return found instanceof Element ? found : null
    } catch {
      return null
    }
  }

  function kickPreview() {
    if (previewFrame) return
    const tick = () => {
      let active = additionsNeedStick()
      for (const session of state.sessions.values()) {
        for (const [prop, edit] of Object.entries(session.edits)) {
          if (!edit.preview) continue
          active = true
          applyPreview(session, prop, edit.preview, false)
        }
        for (const [key, edit] of Object.entries(session.contentEdits || {})) {
          active = true
          applyContent(session, key, edit.to, false)
        }
        if (session.removed) {
          const el = connectedElement(session)
          if (el) {
            active = true
            el.style.setProperty('display', 'none', 'important')
          }
        }
      }
      previewFrame = active ? requestAnimationFrame(tick) : 0
    }
    previewFrame = requestAnimationFrame(tick)
  }

  function additionsNeedStick() {
    let stuck = false
    for (const item of state.additions) {
      if (item.node?.isConnected) continue
      const anchor = resolveAnchor(item)
      if (!anchor) continue
      placeAddition(anchor, item)
      stuck = true
    }
    return stuck
  }

  function rememberPrior(session, el, prop) {
    ensureTrack(session)
    let map = session.priors.get(el)
    if (!map) {
      map = {}
      session.priors.set(el, map)
    }
    if (map[prop]) return
    map[prop] = {
      value: el.style.getPropertyValue(prop),
      priority: el.style.getPropertyPriority(prop),
    }
    if (el === session.el) session.prior[prop] = map[prop]
  }

  function restoreProp(session, prop) {
    ensureTrack(session)
    const nodes = session.touched.size ? session.touched : targetsFor(session, false)
    for (const el of nodes) restoreOn(el, session.priors.get(el)?.[prop], prop)
  }

  function restoreOn(el, prior, prop) {
    if (!el?.isConnected) return
    if (!prior?.value) el.style.removeProperty(prop)
    else el.style.setProperty(prop, prior.value, prior.priority)
  }

  function afterEdit(session, prop) {
    const field = popoverBody.querySelector(`[data-prop="${CSS.escape(prop)}"]`)
    if (field && state.selectedKey === session.key) {
      const dirty = Boolean(session.edits[prop])
      field.classList.toggle('is-dirty', dirty)
      const revert = field.querySelector('.revert')
      if (revert) revert.hidden = !dirty
      const warn = field.querySelector('.warn')
      if (warn) warn.hidden = !(dirty && session.edits[prop]?.unchanged)
    }
    updateDock()
    persistDraft()
  }

  function toggleAddMenu() {
    if (!addMenu.hidden) {
      closeAddMenu()
      return
    }
    const selected = state.sessions.get(state.selectedKey)
    if (!selected?.el?.isConnected) {
      setStatus('Сначала выберите элемент, рядом с которым добавить', 'error')
      return
    }
    addMenu.hidden = false
    placeAddMenu()
  }

  function closeAddMenu() {
    addMenu.hidden = true
  }

  function setAddPlace(place) {
    state.addPlace = place === 'inside' ? 'inside' : 'after'
    for (const button of root.querySelectorAll('[data-place]')) {
      const on = button.getAttribute('data-place') === state.addPlace
      button.classList.toggle('is-on', on)
      button.setAttribute('aria-checked', on ? 'true' : 'false')
    }
  }

  function addElement(kind) {
    const selected = state.sessions.get(state.selectedKey)
    const anchor = selected?.el?.isConnected ? selected.el : null
    if (!anchor || anchor === document.documentElement) {
      closeAddMenu()
      setStatus('Сначала выберите элемент, рядом с которым добавить', 'error')
      return
    }
    if (kind === 'duplicate' && anchor === document.body) {
      closeAddMenu()
      setStatus('Выберите элемент внутри страницы', 'error')
      return
    }
    let position = state.addPlace === 'inside' ? 'inside' : 'after'
    if (anchor === document.body || anchor === document.documentElement) position = 'inside'
    if (position === 'inside' && !canContain(anchor)) {
      position = 'after'
      setStatus('Сюда нельзя вложить, элемент поставлен следом', 'warn')
    }
    const node = buildNode(kind, anchor)
    const id = `rw${Date.now().toString(36)}`
    const html = kind === 'image' ? '<img alt="Изображение">' : htmlSnippet(node)
    node.setAttribute('data-rework-add', id)
    const item = {
      id,
      kind,
      position,
      anchorSelector: selected.selector,
      tag: node.tagName.toLowerCase(),
      text: textSnippet(node),
      classes: [...node.classList].slice(0, 12),
      html,
      component: '',
      file: '',
      anchor: anchorSnapshot(selected),
      node,
    }
    state.additions.push(item)
    placeAddition(anchor, item, { reveal: true })
    closeAddMenu()
    select(node)
    kickPreview()
    updateDock()
    persistDraft()
    if (state.statusKind !== 'warn') {
      setStatus(position === 'inside' ? 'Элемент добавлен внутрь' : 'Элемент добавлен следом', 'ok')
    }
  }

  function cloneClean(source) {
    const copy = source.cloneNode(true)
    if (!(copy instanceof Element)) return copy
    copy.removeAttribute('id')
    copy.removeAttribute('data-rework-add')
    for (const child of copy.querySelectorAll('[id], [data-rework-add]')) {
      child.removeAttribute('id')
      child.removeAttribute('data-rework-add')
    }
    return copy
  }

  function buildNode(kind, anchor) {
    if (kind === 'duplicate') return cloneClean(anchor)
    if (kind === 'button') {
      const node = document.createElement('button')
      node.type = 'button'
      node.textContent = 'Кнопка'
      return node
    }
    if (kind === 'block') {
      const node = document.createElement('div')
      node.textContent = 'Блок'
      return node
    }
    if (kind === 'image') {
      const node = document.createElement('img')
      node.alt = 'Изображение'
      node.width = 160
      node.height = 90
      node.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#d0d0d0"/><text x="80" y="50" text-anchor="middle" fill="#555" font-family="sans-serif" font-size="14">Изображение</text></svg>')
      return node
    }
    const node = document.createElement('p')
    node.textContent = 'Новый текст'
    return node
  }

  function canContain(el) {
    const voids = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr', 'textarea', 'select'])
    return el instanceof Element && !voids.has(el.tagName.toLowerCase())
  }

  function placeAddition(anchor, item, options = {}) {
    const node = item.node
    if (!node || !anchor || anchor === node || node.contains(anchor)) return
    item.anchorEl = anchor
    if (!item.anchorPoint) item.anchorPoint = pointOf(anchor)
    let position = item.position === 'inside' ? 'inside' : 'after'
    if (position === 'inside' && canContain(anchor) && canShowChild(anchor, node) && isVisibleBox(anchor)) {
      anchor.append(node)
    } else {
      position = 'after'
      placeAfter(anchor, node)
    }
    item.position = position
    releaseFromLayer(node)
    if (!isVisibleBox(node)) {
      node.style.setProperty('min-height', '24px', 'important')
      node.style.setProperty('min-width', '24px', 'important')
    }
    if (options.reveal && node.isConnected) node.scrollIntoView({ block: 'center', inline: 'nearest' })
  }

  function placeAfter(anchor, node) {
    let target = visibleFlowAnchor(anchor)
    while (target && target !== document.documentElement) {
      const parent = target.parentElement
      if (parent && canShowChild(parent, node)) {
        target.after(node)
        return
      }
      if (!parent || parent === document.documentElement) break
      target = parent
    }
    document.body.append(node)
  }

  function visibleFlowAnchor(el) {
    let node = el
    while (node && node !== document.body && node !== document.documentElement) {
      if (isVisibleBox(node)) return node
      node = node.parentElement
    }
    return el === document.documentElement ? document.body : el
  }

  function isVisibleBox(el) {
    if (!(el instanceof Element) || !el.isConnected) return false
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.display === 'contents' || style.visibility === 'hidden') return false
    const rect = el.getBoundingClientRect()
    return rect.width >= 2 && rect.height >= 2
  }

  function canShowChild(parent, node) {
    if (!(parent instanceof Element) || !(node instanceof Element)) return false
    const parentTag = parent.tagName
    const childTag = node.tagName
    if (parentTag === 'TABLE' || parentTag === 'THEAD' || parentTag === 'TBODY' || parentTag === 'TFOOT') return childTag === 'TR'
    if (parentTag === 'TR') return childTag === 'TD' || childTag === 'TH'
    if (parentTag === 'UL' || parentTag === 'OL' || parentTag === 'MENU') return childTag === 'LI'
    if (parentTag === 'SELECT') return childTag === 'OPTION' || childTag === 'OPTGROUP'
    if (parentTag === 'P' || /^H[1-6]$/.test(parentTag) || parentTag === 'BUTTON' || parentTag === 'A') {
      return !['DIV', 'P', 'SECTION', 'ARTICLE', 'UL', 'OL', 'LI', 'TABLE', 'FORM', 'HEADER', 'FOOTER', 'MAIN', 'NAV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(childTag)
    }
    return canContain(parent)
  }

  function releaseFromLayer(node) {
    const style = getComputedStyle(node)
    if (style.position === 'fixed' || style.position === 'absolute' || style.position === 'sticky') {
      node.style.setProperty('position', 'relative', 'important')
      for (const prop of ['top', 'right', 'bottom', 'left']) node.style.setProperty(prop, 'auto', 'important')
    }
    node.style.setProperty('grid-area', 'auto', 'important')
    node.style.setProperty('grid-column', 'auto', 'important')
    node.style.setProperty('grid-row', 'auto', 'important')
  }

  function separateCopy(node, sample) {
    if (!node?.isConnected || !sample?.isConnected || node === sample) return
    const copy = node.getBoundingClientRect()
    const origin = sample.getBoundingClientRect()
    const stacked = Math.abs(copy.left - origin.left) < 4 && Math.abs(copy.top - origin.top) < 4
    if (!stacked) return
    releaseFromLayer(node)
    if (sample.parentElement && canShowChild(sample.parentElement, node)) sample.after(node)
    else placeAfter(sample, node)
    node.scrollIntoView({ block: 'center', inline: 'nearest' })
  }

  function pointOf(el) {
    const rect = el.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }

  function resolveAnchor(item) {
    if (item.anchorEl?.isConnected && item.anchorEl !== item.node && !item.node?.contains?.(item.anchorEl)) return item.anchorEl
    if (!item.anchorSelector) return null
    let matches = []
    try {
      matches = [...document.querySelectorAll(item.anchorSelector)]
    } catch {
      return null
    }
    matches = matches.filter((el) => el !== item.node && !el.hasAttribute('data-rework-add') && !item.node?.contains?.(el))
    if (!matches.length) return null
    if (item.anchorPoint) {
      matches.sort((a, b) => distanceTo(a, item.anchorPoint) - distanceTo(b, item.anchorPoint))
    }
    item.anchorEl = matches[0]
    return matches[0]
  }

  function distanceTo(el, point) {
    const rect = el.getBoundingClientRect()
    const x = rect.left + rect.width / 2 - point.x
    const y = rect.top + rect.height / 2 - point.y
    return x * x + y * y
  }

  function queryAnchor(selector) {
    if (!selector) return null
    try {
      const found = document.querySelector(selector)
      return found instanceof Element ? found : null
    } catch {
      return null
    }
  }

  function anchorSnapshot(session) {
    const identity = session.identity || {}
    return {
      tag: identity.tag || '',
      id: identity.id || '',
      classes: identity.classes || [],
      text: identity.text || '',
      component: identity.component || '',
      framework: identity.framework || [],
    }
  }

  function collectAdditions() {
    return state.additions.map((item) => ({
      id: item.id,
      kind: item.kind,
      position: item.position,
      anchorSelector: item.anchorSelector,
      tag: item.tag,
      text: item.text,
      classes: item.classes,
      html: item.html,
      component: item.component || '',
      file: item.file || '',
      anchor: item.anchor,
    }))
  }

  function restoreAddition(item) {
    if (!item?.id || document.querySelector(`[data-rework-add="${CSS.escape(item.id)}"]`)) return true
    const anchor = queryAnchor(item.anchorSelector)
    if (!anchor) return false
    let node
    if (item.kind === 'component') {
      const source = findComponents().find((component) => component.name === item.component && (!item.file || component.file === item.file))
      if (!source?.sample) return false
      node = cloneClean(source.sample)
    } else {
      node = buildNode(item.kind, anchor)
    }
    if (!node) return false
    if (item.kind !== 'duplicate' && item.kind !== 'component' && item.kind !== 'image' && item.text) node.textContent = item.text
    node.setAttribute('data-rework-add', item.id)
    state.additions.push({ ...item, node })
    placeAddition(anchor, state.additions[state.additions.length - 1])
    return true
  }

  function resetAll() {
    for (const item of state.additions) item.node?.remove()
    state.additions = []
    undoMoves()
    state.comment = ''
    commentInput.value = ''
    for (const [key, session] of state.sessions) {
      if (session.el?.getAttribute?.('data-rework-add')) state.sessions.delete(key)
    }
    if (!state.sessions.has(state.selectedKey)) {
      state.selectedKeys = state.selectedKeys.filter((key) => state.sessions.has(key))
      state.selectedKey = state.selectedKeys.at(-1) || ''
      if (!state.selectedKey) popover.hidden = true
    }
    for (const session of state.sessions.values()) {
      if (session.removed && session.el?.isConnected) {
        const prior = session.removedPrior
        if (!prior?.value) session.el.style.removeProperty('display')
        else session.el.style.setProperty('display', prior.value, prior.priority || '')
      }
      session.removed = false
      session.removedPrior = null
      const props = Object.keys(session.edits)
      const contentKeys = Object.keys(session.contentEdits || {})
      session.edits = {}
      for (const prop of props) restoreProp(session, prop)
      for (const key of contentKeys) restoreContent(session, key)
      if (session.contentEdits) session.contentEdits = {}
      session.targets = null
    }
    const selected = state.sessions.get(state.selectedKey)
    if (selected) renderFields(selected)
    updateDock()
    persistDraft()
    setStatus('Правки сброшены', 'ok')
  }

  function changeCount() {
    let count = 0
    for (const session of state.sessions.values()) {
      count += Object.keys(session.edits).length + Object.keys(session.contentEdits || {}).length
      if (session.removed) count += 1
    }
    return count + state.additions.length + state.moves.length
  }

  function gridOption(key, label) {
    const input = h('input', { type: 'checkbox' })
    input.checked = Boolean(state.grid[key])
    input.addEventListener('change', () => {
      state.grid[key] = input.checked
      saveGrid()
      drawGridOverlays()
    })
    return h('label', { class: 'grid-option' }, [input, label])
  }

  function toggleGrid() {
    const el = state.sessions.get(state.selectedKey)?.el
    if (!el?.isConnected) return
    const display = getComputedStyle(el).display
    if (display !== 'grid' && display !== 'inline-grid') {
      setStatus('У этого блока нет сетки', 'warn')
      return
    }
    if (gridShown.has(el)) gridShown.delete(el)
    else gridShown.add(el)
    drawGridOverlays()
    syncGridButton()
  }

  function scheduleGridList() {
    if (gridPanel.hidden) return
    window.clearTimeout(gridListTimer)
    gridListTimer = window.setTimeout(renderGridList, 200)
  }

  function syncGridButton() {
    const el = state.sessions.get(state.selectedKey)?.el
    gridButton.setAttribute('aria-pressed', el && gridShown.has(el) ? 'true' : 'false')
  }

  function colorForGrid(el) {
    if (!gridColor.has(el)) {
      gridColor.set(el, GRID_COLORS[gridColorIndex % GRID_COLORS.length])
      gridColorIndex += 1
    }
    return gridColor.get(el)
  }

  function findGrids() {
    const found = []
    if (!document.body) return found
    for (const el of document.body.querySelectorAll('*')) {
      if (found.length >= 80) break
      if (!(el instanceof Element) || isOwn(el)) continue
      const display = getComputedStyle(el).display
      if (display === 'grid' || display === 'inline-grid') found.push(el)
    }
    return found
  }

  function renderGridList() {
    for (const el of [...gridShown]) if (!el.isConnected) gridShown.delete(el)
    const grids = findGrids()
    if (!grids.length) {
      gridList.replaceChildren(h('p', { class: 'grid-empty' }, ['На странице нет CSS grid']))
      drawGridOverlays()
      syncGridButton()
      return
    }
    gridList.replaceChildren(...grids.map((el) => gridCard(el)))
    drawGridOverlays()
    syncGridButton()
  }

  function gridCard(el) {
    const style = getComputedStyle(el)
    const columnCount = trackCount(el, 'grid-template-columns', style)
    const rowCount = trackCount(el, 'grid-template-rows', style)
    const meta = h('span', { class: 'grid-meta' }, [`${columnCount} × ${rowCount}`])
    const columns = trackControl(el, 'grid-template-columns', 'Колонки', columnCount, trackSizeValue(el, 'grid-template-columns', '1fr'), meta)
    const rows = trackControl(el, 'grid-template-rows', 'Ряды', rowCount, trackSizeValue(el, 'grid-template-rows', 'auto'), meta)
    const gap = gapControl(el, style)
    return h('div', { class: 'grid-card', 'data-grid-for': selectorFor(el) }, [
      gridRow(el, meta),
      h('div', { class: 'grid-size' }, [columns, rows, gap]),
    ])
  }

  function trackCount(el, prop, style) {
    const edited = state.sessions.get(selectorFor(el))?.edits[prop]?.to || ''
    const repeat = edited.match(/repeat\(\s*(\d+)/i)
    if (repeat) return Number(repeat[1])
    return parsePxList(style.getPropertyValue(prop)).length || 1
  }

  function trackSizeValue(el, prop, fallback) {
    const edited = state.sessions.get(selectorFor(el))?.edits[prop]?.to || ''
    const repeat = edited.match(/repeat\(\s*\d+\s*,\s*([^)]+)\)/i)
    return repeat ? repeat[1].trim() : fallback
  }

  function trackControl(el, prop, label, count, size, meta) {
    const countInput = h('input', {
      class: 'value',
      type: 'text',
      inputmode: 'numeric',
      spellcheck: 'false',
      autocomplete: 'off',
      value: String(count),
      'aria-label': label,
    })
    const sizeInput = h('input', {
      class: 'value',
      type: 'text',
      spellcheck: 'false',
      autocomplete: 'off',
      value: size,
      'aria-label': `Размер: ${label}`,
    })
    const apply = () => {
      const nextCount = clamp(Math.round(Number.parseFloat(countInput.value)) || 1, 1, 24)
      const nextSize = cleanTrackSize(sizeInput.value, prop === 'grid-template-rows' ? 'auto' : '1fr')
      countInput.value = String(nextCount)
      sizeInput.value = nextSize
      writeGrid(el, prop, `repeat(${nextCount}, ${nextSize})`)
      const columns = trackCount(el, 'grid-template-columns', getComputedStyle(el))
      const rows = trackCount(el, 'grid-template-rows', getComputedStyle(el))
      meta.textContent = `${columns} × ${rows}`
    }
    countInput.addEventListener('change', apply)
    sizeInput.addEventListener('change', apply)
    bindStepper(countInput, { prop: 'z-index', unit: () => '', commit: apply })
    return h('label', { class: 'grid-size-row' }, [
      h('span', {}, [label]),
      countInput,
      sizeInput,
    ])
  }

  function gapControl(el, style) {
    const edited = state.sessions.get(selectorFor(el))?.edits.gap?.to
    const current = edited || style.columnGap || style.gap || '0px'
    const input = h('input', {
      class: 'value',
      type: 'text',
      spellcheck: 'false',
      autocomplete: 'off',
      value: String(current).split(' ')[0],
      'aria-label': 'Интервал',
    })
    const apply = () => {
      const next = cleanTrackSize(input.value, '0px')
      input.value = next
      writeGrid(el, 'gap', next)
    }
    input.addEventListener('change', apply)
    bindStepper(input, {
      prop: 'gap',
      unit: () => unitFrom(input.value) || 'px',
      commit: apply,
    })
    return h('label', { class: 'grid-size-row is-gap' }, [h('span', {}, ['Интервал']), input])
  }

  function cleanTrackSize(value, fallback) {
    const text = String(value ?? '').trim()
    if (!text) return fallback
    if (/^-?\d+(?:\.\d+)?$/.test(text)) return `${text}px`
    return text
  }

  function writeGrid(el, prop, value) {
    const session = sessionFor(el)
    if (!(prop in session.original) && el.isConnected) {
      session.original[prop] = getComputedStyle(el).getPropertyValue(prop).trim()
    }
    session.scope = 'instance'
    writeProp(session, prop, value, { solo: true })
    if (!gridShown.has(el)) gridShown.add(el)
    const row = gridList.querySelector(`[data-grid-for="${CSS.escape(selectorFor(el))}"] input[type="checkbox"]`)
    if (row) row.checked = true
    drawGridOverlays()
    updateDock()
  }

  function gridRow(el, meta) {
    const color = colorForGrid(el)
    const box = h('input', { type: 'checkbox', 'aria-label': `Показать сетку ${describe(el)}` })
    box.checked = gridShown.has(el)
    box.addEventListener('change', () => {
      if (box.checked) gridShown.add(el)
      else gridShown.delete(el)
      drawGridOverlays()
      syncGridButton()
    })
    const name = h('button', {
      type: 'button',
      class: 'grid-name',
      title: describe(el),
      onclick: () => {
        el.scrollIntoView({ block: 'center', inline: 'nearest' })
        if (!gridShown.has(el)) {
          gridShown.add(el)
          box.checked = true
          drawGridOverlays()
          syncGridButton()
        }
      },
    }, [describe(el)])
    const swatch = h('i', { class: 'grid-swatch' })
    swatch.style.background = color
    return h('div', { class: 'grid-row' }, [
      box,
      swatch,
      name,
      meta,
    ])
  }

  function drawGridOverlays() {
    gridOverlay.replaceChildren()
    const active = [...gridShown].filter((el) => el.isConnected)
    gridOverlay.hidden = active.length === 0
    for (const el of active) {
      const style = getComputedStyle(el)
      if (style.display !== 'grid' && style.display !== 'inline-grid') continue
      const layer = gridLayer(el, style)
      if (layer) gridOverlay.append(layer)
    }
  }

  function gridLayer(el, style) {
    const box = contentBox(el, style)
    if (box.width < 1 || box.height < 1) return null
    const color = colorForGrid(el)
    const columns = parsePxList(style.gridTemplateColumns)
    const rows = parsePxList(style.gridTemplateRows)
    if (!columns.length) columns.push(box.width)
    if (!rows.length) rows.push(box.height)
    const x = axisLines(columns, parseFloat(style.columnGap) || 0, box.width, style.justifyContent)
    const y = axisLines(rows, parseFloat(style.rowGap) || 0, box.height, style.alignContent)
    const layer = h('div', { class: 'grid-layer' })
    const bounds = h('i', { class: 'grid-bounds' })
    placeRect(bounds, box.left, box.top, box.width, box.height)
    bounds.style.borderColor = color
    layer.append(bounds)
    for (const gap of x.gaps) {
      const mark = h('i', { class: 'grid-gap' })
      placeRect(mark, box.left + gap.start, box.top, gap.size, box.height)
      mark.style.background = hexToRgba(color, 0.16)
      layer.append(mark)
    }
    for (const gap of y.gaps) {
      const mark = h('i', { class: 'grid-gap' })
      placeRect(mark, box.left, box.top + gap.start, box.width, gap.size)
      mark.style.background = hexToRgba(color, 0.16)
      layer.append(mark)
    }
    x.lines.forEach((line, index) => {
      const node = h('i', { class: 'grid-line vertical' })
      placeRect(node, box.left + line, box.top, 1, box.height)
      node.style.background = color
      layer.append(node)
      if (state.grid.numbers) layer.append(gridBadge(`${box.left + line}px`, `${box.top}px`, String(index + 1), color, 'grid-index top'))
    })
    y.lines.forEach((line, index) => {
      const node = h('i', { class: 'grid-line horizontal' })
      placeRect(node, box.left, box.top + line, box.width, 1)
      node.style.background = color
      layer.append(node)
      if (state.grid.numbers) layer.append(gridBadge(`${box.left}px`, `${box.top + line}px`, String(index + 1), color, 'grid-index left'))
    })
    if (state.grid.sizes) {
      x.sizes.forEach((size, index) => {
        if (size < 20) return
        layer.append(gridBadge(`${box.left + x.lines[index] + size / 2}px`, `${box.top + 8}px`, `${Math.round(size)}`, color, 'grid-track'))
      })
      y.sizes.forEach((size, index) => {
        if (size < 16) return
        layer.append(gridBadge(`${box.left + 8}px`, `${box.top + y.lines[index] + size / 2}px`, `${Math.round(size)}`, color, 'grid-track'))
      })
    }
    if (state.grid.areas) {
      for (const area of parseAreas(style.gridTemplateAreas)) {
        const left = x.lines[area.col]
        const top = y.lines[area.row]
        const right = x.lines[area.colEnd] + x.sizes[area.colEnd]
        const bottom = y.lines[area.rowEnd] + y.sizes[area.rowEnd]
        if (![left, top, right, bottom].every(Number.isFinite)) continue
        layer.append(gridBadge(`${box.left + (left + right) / 2}px`, `${box.top + (top + bottom) / 2}px`, area.name, color, 'grid-area'))
      }
    }
    return layer
  }

  function gridBadge(left, top, text, color, className) {
    const badge = h('b', { class: className }, [text])
    badge.style.left = left
    badge.style.top = top
    badge.style.background = className.includes('grid-track') ? '#fff' : color
    badge.style.color = className.includes('grid-track') ? color : '#fff'
    if (className.includes('grid-track') || className.includes('grid-area')) badge.style.borderColor = color
    return badge
  }

  function placeRect(node, left, top, width, height) {
    node.style.left = `${left}px`
    node.style.top = `${top}px`
    node.style.width = `${width}px`
    node.style.height = `${height}px`
  }

  function contentBox(el, style) {
    const rect = el.getBoundingClientRect()
    const left = rect.left + (Number.parseFloat(style.borderLeftWidth) || 0) + (Number.parseFloat(style.paddingLeft) || 0)
    const top = rect.top + (Number.parseFloat(style.borderTopWidth) || 0) + (Number.parseFloat(style.paddingTop) || 0)
    const right = rect.right - (Number.parseFloat(style.borderRightWidth) || 0) - (Number.parseFloat(style.paddingRight) || 0)
    const bottom = rect.bottom - (Number.parseFloat(style.borderBottomWidth) || 0) - (Number.parseFloat(style.paddingBottom) || 0)
    return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
  }

  function parsePxList(value) {
    if (!value || value === 'none') return []
    return [...String(value).matchAll(/[\d.]+px/g)].map((item) => Number.parseFloat(item[0]))
  }

  function axisLines(tracks, gap, size, align) {
    const used = tracks.reduce((sum, track) => sum + track, 0) + gap * Math.max(0, tracks.length - 1)
    const free = size - used
    let offset = 0
    let between = gap
    const mode = align === 'normal' || align === 'stretch' ? 'start' : align
    if (free > 1 && mode === 'center') offset = free / 2
    else if (free > 1 && (mode === 'end' || mode === 'flex-end' || mode === 'right')) offset = free
    else if (free > 1 && tracks.length > 1 && (mode === 'space-between' || mode === 'space-around' || mode === 'space-evenly')) {
      const spaces = mode === 'space-between' ? tracks.length - 1 : mode === 'space-evenly' ? tracks.length + 1 : tracks.length
      const share = free / spaces
      between = gap + share
      if (mode === 'space-evenly') offset = share
      if (mode === 'space-around') offset = share / 2
    }
    const lines = [offset]
    const gaps = []
    let cursor = offset
    tracks.forEach((track, index) => {
      cursor += track
      if (index < tracks.length - 1 && between > 0.5) {
        gaps.push({ start: cursor, size: between })
        cursor += between
      }
      lines.push(cursor)
    })
    return { lines, gaps, sizes: tracks }
  }

  function parseAreas(value) {
    if (!value || value === 'none') return []
    const rows = [...String(value).matchAll(/"([^"]*)"/g)].map((item) => item[1].trim().split(/\s+/).filter(Boolean))
    const seen = new Map()
    rows.forEach((row, rowIndex) => {
      row.forEach((name, colIndex) => {
        if (!name || name === '.') return
        const area = seen.get(name) || { name, row: rowIndex, col: colIndex, rowEnd: rowIndex, colEnd: colIndex }
        area.rowEnd = rowIndex
        area.colEnd = colIndex
        seen.set(name, area)
      })
    })
    return [...seen.values()]
  }

  function saveGrid() {
    chrome.storage.local.set({
      pageGrid: {
        numbers: state.grid.numbers,
        sizes: state.grid.sizes,
        areas: state.grid.areas,
      },
    }).catch(() => {})
  }

  function applyStoredGrid(saved) {
    if (!saved || typeof saved !== 'object') return
    for (const key of ['numbers', 'sizes', 'areas']) {
      if (typeof saved[key] === 'boolean') state.grid[key] = saved[key]
    }
    for (const input of gridPanel.querySelectorAll('.grid-option input')) {
      const label = input.parentElement?.textContent || ''
      if (label.startsWith('Номера')) input.checked = state.grid.numbers
      if (label.startsWith('Размеры')) input.checked = state.grid.sizes
      if (label.startsWith('Имена')) input.checked = state.grid.areas
    }
  }

  function placeGridPanel() {
    if (gridPanel.hidden || gridPanel.dataset.moved === 'true') return
    gridPanel.style.right = 'auto'
    gridPanel.style.top = 'auto'
    gridPanel.style.left = '8px'
    gridPanel.style.bottom = '72px'
  }

  function hexToRgba(hex, alpha) {
    const match = String(hex).match(/^#([0-9a-f]{6})$/i)
    if (!match) return `rgba(255, 59, 107, ${alpha})`
    const value = Number.parseInt(match[1], 16)
    return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
  }

  function updateDock() {
    const count = changeCount()
    const hasComment = Boolean(state.comment.trim())
    const selected = state.sessions.get(state.selectedKey)
    const selectedCount = selectionElements().length
    if (selectedCount > 1) targetName.textContent = selectionTitle(selectedCount)
    else if (selected?.el?.isConnected) targetName.textContent = describe(selected.el)
    else if (selected) targetName.textContent = selected.selector
    else targetName.textContent = count > 0 ? 'Есть правки' : 'Ткните в элемент'
    reworkButton.hidden = count === 0 && !hasComment
    resetButton.hidden = count === 0 && !hasComment
    countNode.hidden = count === 0
    countNode.textContent = String(count)
    reworkButton.setAttribute('aria-label', `Rework, ${count}`)
    reworkButton.setAttribute('aria-busy', 'false')
    chrome.runtime.sendMessage({ type: 'rework:badge', count: state.enabled ? count : 0 }).catch(() => {})
  }

  function setStatus(text, kind) {
    state.status = text
    state.statusKind = kind
    statusLine.textContent = text
    statusLine.title = text
    statusLine.className = kind ? `status ${kind}` : 'status'
    statusLine.hidden = !text
  }

  function selectionFocus() {
    const session = state.sessions.get(state.selectedKey)
    if (!session) return null
    const identity = session.identity || {}
    return {
      selector: session.selector,
      tag: identity.tag || '',
      id: identity.id || '',
      classes: identity.classes || [],
      text: identity.text || '',
      component: identity.component || '',
      framework: identity.framework || [],
      scope: session.scope === 'instance' ? 'instance' : 'component',
    }
  }

  function collectChanges() {
    const changes = []
    for (const session of state.sessions.values()) {
      const edits = Object.entries(session.edits).map(([property, value]) => ({
        property,
        from: value.from,
        to: value.to,
      }))
      const content = Object.entries(session.contentEdits || {}).map(([name, value]) => ({
        name,
        from: value.from,
        to: value.to,
      }))
      if (!edits.length && !content.length && !session.removed) continue
      const identity = session.identity || {}
      changes.push({
        selector: session.selector,
        tag: identity.tag || '',
        id: identity.id || '',
        classes: identity.classes || [],
        text: identity.text || '',
        html: identity.html || '',
        attributes: identity.attributes || {},
        framework: identity.framework || [],
        instances: session.removed || session.scope === 'instance' ? 1 : (peerCount(session) || 1),
        scope: session.removed || session.scope === 'instance' ? 'instance' : 'component',
        removed: Boolean(session.removed),
        edits,
        content,
      })
    }
    return changes
  }

  function collectMoves() {
    return state.moves.map((move) => ({
      fromSelector: move.fromSelector,
      parentSelector: move.parentSelector,
      beforeSelector: move.beforeSelector || '',
      place: move.place === 'before' ? 'before' : 'end',
      element: move.element,
      parent: move.parent,
      before: move.before,
    }))
  }

  function persistDraft() {
    window.clearTimeout(persistTimer)
    persistTimer = window.setTimeout(() => {
      const changes = collectChanges()
      const additions = collectAdditions()
      const moves = collectMoves()
      const comment = state.comment.trim()
      const draft = changes.length || additions.length || moves.length || comment ? { version: 2, changes, additions, moves, comment } : null
      chrome.runtime.sendMessage({ type: 'rework:draft', draft }).catch(() => {})
    }, 250)
  }

  async function restoreDraft(finalPass) {
    const epoch = commentEpoch
    let response
    try {
      response = await chrome.runtime.sendMessage({ type: 'rework:draft:get' })
    } catch {
      return
    }
    const draft = response?.draft
    if (epoch === commentEpoch && draft && !Array.isArray(draft) && typeof draft.comment === 'string' && !state.comment) {
      state.comment = draft.comment
      commentInput.value = draft.comment
    }
    const changes = Array.isArray(draft) ? draft : draft?.changes
    const additions = Array.isArray(draft?.additions) ? draft.additions : []
    const moves = Array.isArray(draft?.moves) ? draft.moves : []
    if (!Array.isArray(changes) && !additions.length && !moves.length) return
    for (const item of additions) {
      const key = `add:${item?.id || ''}`
      if (!item?.id || restored.has(key)) continue
      if (!restoreAddition(item) && !finalPass) continue
      restored.add(key)
    }
    if (!Array.isArray(changes)) {
      restoreMoveList(moves)
      updateDock()
      kickPreview()
      return
    }
    for (const change of changes) {
      if (!change?.selector || restored.has(change.selector) || !Array.isArray(change.edits)) continue
      let el = null
      try {
        el = document.querySelector(change.selector)
      } catch {
        el = null
      }
      if (!el && !finalPass) continue
      const session = el ? sessionFor(el) : headlessSession(change)
      if (change.scope === 'instance') session.scope = 'instance'
      for (const edit of change.edits) {
        if (!edit?.property || !edit.to) continue
        if (!KNOWN.has(edit.property) && !session.extras.includes(edit.property)) session.extras.push(edit.property)
        if (!(edit.property in session.original)) session.original[edit.property] = edit.from || ''
        writeProp(session, edit.property, edit.to, { quiet: true })
      }
      for (const item of change.content || []) {
        if (!item?.name) continue
        ensureContent(session)
        if (!(item.name in session.contentOriginal)) session.contentOriginal[item.name] = item.from || ''
        writeContent(session, item.name, item.to ?? '', { quiet: true })
      }
      if (change.removed) {
        session.removed = true
        const node = session.el
        if (node?.isConnected) {
          if (!session.removedPrior) {
            session.removedPrior = {
              value: node.style.getPropertyValue('display'),
              priority: node.style.getPropertyPriority('display'),
            }
          }
          node.style.setProperty('display', 'none', 'important')
        }
      }
      restored.add(change.selector)
    }
    restoreMoveList(moves)
    updateDock()
    kickPreview()
  }

  function restoreMoveList(moves) {
    for (const item of moves) {
      const key = `move:${item?.fromSelector || ''}:${item?.beforeSelector || ''}:${item?.place || ''}`
      if (!item?.fromSelector || !item.parentSelector || restored.has(key)) continue
      const el = queryAnchor(item.fromSelector)
      const parent = queryAnchor(item.parentSelector)
      if (!el || !parent || el === parent) continue
      if (el.parentElement !== parent && parent.contains(el)) continue
      const before = item.place === 'before' ? queryAnchor(item.beforeSelector) : null
      if (item.place === 'before' && (!before || before.parentElement !== parent || before === el)) continue
      const home = { parent: el.parentElement, next: el.nextSibling }
      parent.insertBefore(el, before)
      state.moves.push({
        el,
        home,
        fromSelector: item.fromSelector,
        parentSelector: item.parentSelector,
        beforeSelector: item.beforeSelector || '',
        place: item.place === 'before' ? 'before' : 'end',
        element: item.element,
        parent: item.parent,
        before: item.before || null,
      })
      restored.add(key)
    }
  }

  function headlessSession(change) {
    const existing = state.sessions.get(change.selector)
    if (existing) return existing
    const framework = Array.isArray(change.framework) ? change.framework : []
    const session = {
      key: change.selector,
      el: null,
      selector: change.selector,
      identity: {
        tag: change.tag || '',
        id: change.id || '',
        classes: change.classes || [],
        text: change.text || '',
        html: change.html || '',
        attributes: change.attributes || {},
        framework,
        component: framework.find((item) => item.name)?.name || '',
      },
      original: {},
      edits: {},
      prior: {},
      priors: new WeakMap(),
      touched: new Set(),
      targets: null,
      matchList: null,
      scope: change.scope === 'instance' ? 'instance' : 'component',
      extras: [],
    }
    state.sessions.set(change.selector, session)
    return session
  }

  async function sendRework() {
    const changes = collectChanges()
    const additions = collectAdditions()
    const moves = collectMoves()
    const comment = state.comment.trim()
    if (!changes.length && !additions.length && !moves.length && !comment) return
    const projectPath = projectInput.value.trim()
    if (!projectPath) {
      if (settings.hidden) toggleSettings()
      projectInput.focus()
      setStatus('Укажите папку проекта', 'error')
      return
    }
    saveSettings()
    const body = {
      projectPath,
      pageUrl: location.href,
      pageTitle: document.title,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      colorScheme: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      changes,
      additions,
      moves,
      comment,
      focus: selectionFocus(),
    }
    const token = ++followToken
    commitSent()
    updateDock()
    scheduleSync()
    setStatus('Отправляю правки…', 'info')
    try {
      const response = await api('/rework', { method: 'POST', body })
      if (token !== followToken) return
      if (!response.body?.jobId) throw new Error(response.body?.error || 'Мост не принял запрос')
      const job = response.body.status === 'running' ? await poll(response.body.jobId, token) : response.body
      if (token !== followToken) return
      if (job.status === 'finished') {
        clearSentComment(comment)
        setStatus(short(job.summary || 'Готово, правки применены в коде'), 'ok')
        return
      }
      if (job.status === 'saved') {
        clearSentComment(comment)
        setStatus(job.error || 'Запрос сохранён в проекте', 'warn')
        return
      }
      throw new Error(job.error || 'Не удалось применить правки')
    } catch (error) {
      if (token !== followToken) return
      setStatus(error instanceof Error ? error.message : 'Не удалось отправить', 'error')
    }
  }

  async function poll(jobId, token) {
    const started = Date.now()
    while (Date.now() - started < 20 * 60 * 1000) {
      await delay(1500)
      const response = await api(`/jobs/${jobId}`)
      const job = response.body
      if (!job || job.error === 'Задача не найдена') throw new Error('Мост потерял задачу')
      if (job.status === 'running') {
        if (token === followToken) setStatus('Агент применяет правки в проекте…', 'info')
        continue
      }
      return job
    }
    throw new Error('Агент ещё работает. Откройте папку проекта в Cursor.')
  }

  function clearComment() {
    commentEpoch += 1
    state.comment = ''
    commentInput.value = ''
  }

  function clearSentComment(sent) {
    if (!sent || commentInput.value.trim() !== sent) return
    clearComment()
    updateDock()
    persistDraft()
  }

  function commitSent() {
    window.clearTimeout(persistTimer)
    for (const session of state.sessions.values()) {
      if (session.el?.isConnected) {
        const computed = getComputedStyle(session.el)
        for (const prop of Object.keys(session.edits)) {
          session.original[prop] = computed.getPropertyValue(prop).trim()
        }
      }
      session.edits = {}
      session.removed = false
      session.removedPrior = null
      session.prior = {}
      session.priors = new WeakMap()
      session.touched = new Set()
      session.targets = null
      if (session.contentEdits) {
        for (const [key, edit] of Object.entries(session.contentEdits)) {
          if (!session.contentOriginal) session.contentOriginal = {}
          session.contentOriginal[key] = edit.to
        }
        session.contentEdits = {}
        session.contentPrior = new WeakMap()
      }
    }
    state.additions = []
    state.moves = []
    clearComment()
    const selected = state.sessions.get(state.selectedKey)
    if (selected) renderFields(selected)
    chrome.runtime.sendMessage({ type: 'rework:draft', draft: null }).catch(() => {})
  }

  async function checkHealth() {
    dot.className = 'dot checking'
    try {
      const response = await api('/health')
      if (!response.ok) throw new Error('down')
      dot.className = 'dot ok'
      dot.title = response.body?.hasKey ? 'Мост запущен, ключ есть' : 'Мост запущен, нет CURSOR_API_KEY'
      if (response.body?.defaultProject && !projectInput.value.trim()) {
        projectInput.value = response.body.defaultProject
        saveSettings()
      }
      if (state.statusKind === 'bridge') setStatus('', '')
    } catch {
      dot.className = 'dot down'
      dot.title = 'Мост не запущен'
      if (!state.status || state.statusKind === 'bridge') {
        setStatus('Мост не запущен. В папке инструмента выполните npm run bridge', 'error')
        state.statusKind = 'bridge'
      }
    }
  }

  async function api(pathname, options) {
    const base = (bridgeInput.value || DEFAULT_BRIDGE).replace(/\/$/, '')
    let response
    try {
      response = await chrome.runtime.sendMessage({
        type: 'rework:api',
        url: base + pathname,
        init: {
          method: options?.method || 'GET',
          headers: options?.body ? { 'content-type': 'application/json' } : {},
          body: options?.body ? JSON.stringify(options.body) : undefined,
        },
      })
    } catch {
      throw new Error('Обновите страницу: расширение перезагрузилось')
    }
    if (!response) throw new Error('Мост не запущен. В папке инструмента выполните npm run bridge')
    if (response.status === 0) throw new Error(response.body?.error || 'Мост не запущен')
    if (!response.ok && response.status !== 202) {
      throw new Error(response.body?.error || 'Мост не принял запрос')
    }
    return response
  }

  function scheduleSync() {
    if (syncFrame) return
    syncFrame = requestAnimationFrame(() => {
      syncFrame = 0
      syncBoxes()
    })
  }

  function syncBoxes() {
    placeBox(hoverBox, state.inspecting ? state.hoverEl : null)
    const selected = state.sessions.get(state.selectedKey)
    const selectedEl = selected?.el?.isConnected ? selected.el : null
    placeBox(selectedBox, selectedEl)
    syncSelectionBoxes(selectionElements().filter((el) => el !== selectedEl))
    syncWait()
    if (!popover.hidden) placePopover()
    if (gridShown.size) drawGridOverlays()
  }

  function syncSelectionBoxes(elements) {
    const boxes = [...selectLayer.children]
    while (boxes.length < elements.length) {
      const node = box('selected')
      const label = node.querySelector(':scope > span')
      if (label) label.hidden = true
      selectLayer.append(node)
      boxes.push(node)
    }
    while (boxes.length > elements.length) boxes.pop().remove()
    elements.forEach((el, index) => {
      placeBox(boxes[index], el)
      const hint = boxes[index].querySelector('.drag-hint')
      if (hint) hint.hidden = true
    })
  }

  function waitTargets() {
    const nodes = []
    const seen = new Set()
    const add = (el) => {
      if (!(el instanceof Element) || !el.isConnected || seen.has(el) || el === host || host.contains(el)) return
      seen.add(el)
      nodes.push(el)
    }
    for (const session of state.sessions.values()) {
      const hasEdits = Object.keys(session.edits).length || Object.keys(session.contentEdits || {}).length || session.removed
      if (!hasEdits) continue
      const list = session.scope === 'instance' || session.removed
        ? [connectedElement(session)]
        : targetsFor(session, false)
      for (const el of list) add(el)
    }
    for (const item of state.additions) add(item.node)
    for (const move of state.moves) add(move.el)
    if (!nodes.length) {
      const selected = state.sessions.get(state.selectedKey)
      if (selected) add(connectedElement(selected))
    }
    return nodes
  }

  function syncWait() {
    const targets = state.waitEls
    const boxes = [...waitLayer.children]
    while (boxes.length < targets.length) {
      const node = h('div', { class: 'wait', hidden: true }, [
        h('b', {}, [h('i'), h('span', {}, ['Ждём ответ'])]),
      ])
      waitLayer.append(node)
      boxes.push(node)
    }
    while (boxes.length > targets.length) boxes.pop().remove()
    targets.forEach((el, index) => placeWait(boxes[index], el))
  }

  function placeWait(node, el) {
    if (!el?.isConnected) {
      node.hidden = true
      return
    }
    const rect = el.getBoundingClientRect()
    if (rect.width < 1 && rect.height < 1) {
      node.hidden = true
      return
    }
    node.hidden = false
    node.style.left = `${rect.left}px`
    node.style.top = `${rect.top}px`
    node.style.width = `${rect.width}px`
    node.style.height = `${rect.height}px`
    const label = node.querySelector('b span')
    if (label) label.hidden = rect.width < 132 || rect.height < 36
  }

  function placeBox(node, el) {
    if (!el) {
      node.hidden = true
      return
    }
    const rect = el.getBoundingClientRect()
    if (rect.width < 1 && rect.height < 1) {
      node.hidden = true
      return
    }
    node.hidden = false
    node.style.left = `${rect.left}px`
    node.style.top = `${rect.top}px`
    node.style.width = `${rect.width}px`
    node.style.height = `${rect.height}px`
    const label = node.querySelector(':scope > span')
    if (label) {
      label.textContent = describe(el)
      label.style.top = rect.top < 26 ? '2px' : '-22px'
    }
    const hint = node.querySelector('.drag-hint')
    const toolbar = node.querySelector('.box-toolbar')
    if (toolbar) {
      toolbar.classList.toggle('is-many', state.selectedKeys.length > 1)
      const grip = toolbar.querySelector('.drag-hint')
      if (grip) grip.hidden = !canDrag(el)
      toolbar.style.top = rect.top < 36 ? '4px' : '-34px'
    } else if (hint) {
      hint.hidden = !canDrag(el)
      hint.style.top = rect.top < 30 ? '4px' : '-26px'
      hint.style.bottom = 'auto'
    }
  }

  function startResize(event, name) {
    if (event.button !== 0) return
    const sessions = selectedSessions()
    if (!sessions.length) return
    event.preventDefault()
    event.stopPropagation()
    const east = name === 'e' || name === 'ne' || name === 'se'
    const west = name === 'w' || name === 'nw' || name === 'sw'
    const south = name === 's' || name === 'se' || name === 'sw'
    const north = name === 'n' || name === 'ne' || name === 'nw'
    const cursor = east || west ? (north || south ? (name === 'ne' || name === 'sw' ? 'nesw' : 'nwse') : 'ew') : 'ns'
    const starts = new Map()
    for (const session of sessions) {
      const rect = session.el.getBoundingClientRect()
      const style = getComputedStyle(session.el)
      const chromeX = style.boxSizing === 'border-box' ? 0 : parsed(style.paddingLeft) + parsed(style.paddingRight) + parsed(style.borderLeftWidth) + parsed(style.borderRightWidth)
      const chromeY = style.boxSizing === 'border-box' ? 0 : parsed(style.paddingTop) + parsed(style.paddingBottom) + parsed(style.borderTopWidth) + parsed(style.borderBottomWidth)
      starts.set(session, {
        w: Math.max(0, rect.width - chromeX),
        h: Math.max(0, rect.height - chromeY),
        ml: parsed(style.marginLeft),
        mt: parsed(style.marginTop),
      })
    }
    const startX = event.clientX
    const startY = event.clientY
    document.documentElement.classList.add('rework-resizing', `rework-resize-${cursor}`)
    const move = (ev) => {
      const dx = ev.clientX - startX
      const dy = ev.clientY - startY
      let dw = east ? dx : west ? -dx : 0
      let dh = south ? dy : north ? -dy : 0
      const primary = state.sessions.get(state.selectedKey)
      const base = starts.get(primary) || starts.values().next().value
      if (ev.shiftKey && (east || west) && (north || south) && base?.h) {
        const aspect = base.w / base.h
        if (Math.abs(dw) >= Math.abs(dh * aspect)) dh = dw / aspect
        else dw = dh * aspect
      }
      for (const [session, start] of starts) {
        if (east || west) {
          const next = Math.max(8, Math.round(start.w + dw))
          writeProp(session, 'width', `${next}px`, { solo: true, quiet: true })
          if (west) writeProp(session, 'margin-left', `${Math.round(start.ml - (next - start.w))}px`, { solo: true, quiet: true })
        }
        if (north || south) {
          const next = Math.max(8, Math.round(start.h + dh))
          writeProp(session, 'height', `${next}px`, { solo: true, quiet: true })
          if (north) writeProp(session, 'margin-top', `${Math.round(start.mt - (next - start.h))}px`, { solo: true, quiet: true })
        }
      }
      scheduleSync()
    }
    const up = () => {
      document.documentElement.classList.remove('rework-resizing', 'rework-resize-ew', 'rework-resize-ns', 'rework-resize-nwse', 'rework-resize-nesw')
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      const primary = state.sessions.get(state.selectedKey)
      if (primary) renderFields(primary)
      updateDock()
      kickPreview()
      persistDraft()
    }
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
  }

  function parsed(value) {
    const number = Number.parseFloat(value)
    return Number.isFinite(number) ? number : 0
  }

  function placePopover() {
    if (popover.dataset.moved === 'true') return
    const margin = 8
    popover.style.left = 'auto'
    popover.style.right = `${margin}px`
    popover.style.bottom = 'auto'
    popover.style.top = `${margin}px`
    popover.style.maxHeight = `${Math.max(220, window.innerHeight - margin * 2)}px`
    if (popover.dataset.sized === 'true') return
    popover.style.width = '320px'
    popover.style.height = 'auto'
  }

  function enableResize(panel) {
    for (const name of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const handle = h('i', { class: `panel-resize ${name}`, title: 'Изменить размер' })
      handle.addEventListener('pointerdown', (event) => startPanelResize(event, panel, name))
      panel.append(handle)
    }
  }

  function startPanelResize(event, panel, name) {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const rect = panel.getBoundingClientRect()
    const startX = event.clientX
    const startY = event.clientY
    panel.dataset.moved = 'true'
    panel.dataset.sized = 'true'
    panel.style.right = 'auto'
    panel.style.bottom = 'auto'
    panel.style.left = `${rect.left}px`
    panel.style.top = `${rect.top}px`
    panel.style.width = `${rect.width}px`
    panel.style.height = `${rect.height}px`
    const move = (ev) => {
      const dx = ev.clientX - startX
      const dy = ev.clientY - startY
      let width = rect.width
      let height = rect.height
      if (name.includes('e')) width = rect.width + dx
      if (name.includes('w')) width = rect.width - dx
      if (name.includes('s')) height = rect.height + dy
      if (name.includes('n')) height = rect.height - dy
      width = clamp(width, 280, window.innerWidth - 16)
      height = clamp(height, 240, window.innerHeight - 16)
      let left = name.includes('w') ? rect.right - width : rect.left
      let top = name.includes('n') ? rect.bottom - height : rect.top
      left = clamp(left, 8, Math.max(8, window.innerWidth - width - 8))
      top = clamp(top, 8, Math.max(8, window.innerHeight - height - 8))
      panel.style.left = `${left}px`
      panel.style.top = `${top}px`
      panel.style.width = `${width}px`
      panel.style.height = `${height}px`
    }
    const up = () => {
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      savePanelPositions()
    }
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
  }

  function enableDrag(panel, name, handles) {
    panel.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return
      const handle = event.target.closest(handles)
      if (!handle || !panel.contains(handle)) return
      if (event.target.closest('button, input, textarea, select, a')) return
      event.preventDefault()
      const rect = panel.getBoundingClientRect()
      const originLeft = rect.left
      const originTop = rect.top
      const startX = event.clientX
      const startY = event.clientY
      panel.dataset.moved = 'true'
      panel.style.right = 'auto'
      panel.style.bottom = 'auto'
      panel.style.transform = 'none'
      panel.style.left = `${originLeft}px`
      panel.style.top = `${originTop}px`
      if (panel === popover || panel === settings) {
        panel.style.width = `${rect.width}px`
        panel.style.height = `${rect.height}px`
      }
      if (panel === popover) panel.dataset.sized = 'true'
      panel.classList.add('is-dragging')
      const move = (ev) => {
        const left = clamp(originLeft + ev.clientX - startX, 8, Math.max(8, window.innerWidth - panel.offsetWidth - 8))
        const top = clamp(originTop + ev.clientY - startY, 8, Math.max(8, window.innerHeight - panel.offsetHeight - 8))
        panel.style.left = `${left}px`
        panel.style.top = `${top}px`
        if (name === 'dock') placeAddMenu()
      }
      const up = () => {
        panel.classList.remove('is-dragging')
        window.removeEventListener('pointermove', move, true)
        window.removeEventListener('pointerup', up, true)
        savePanelPositions()
      }
      window.addEventListener('pointermove', move, true)
      window.addEventListener('pointerup', up, true)
    })
  }

  function placeAddMenu() {
    if (addMenu.hidden || addMenu.dataset.moved === 'true') return
    const dockRect = dock.getBoundingClientRect()
    const width = addMenu.offsetWidth || 220
    const height = addMenu.offsetHeight || 220
    const left = clamp(dockRect.left + dockRect.width / 2 - width / 2, 8, Math.max(8, window.innerWidth - width - 8))
    const top = clamp(dockRect.top - height - 8, 8, Math.max(8, window.innerHeight - height - 8))
    addMenu.style.transform = 'none'
    addMenu.style.right = 'auto'
    addMenu.style.bottom = 'auto'
    addMenu.style.left = `${left}px`
    addMenu.style.top = `${top}px`
  }

  function clampMovedPanels() {
    for (const panel of [popover, settings, dock, addMenu, gridPanel]) {
      if (panel.hidden) continue
      if (panel.dataset.sized === 'true') {
        const width = clamp(panel.offsetWidth, 280, Math.max(280, window.innerWidth - 16))
        const height = clamp(panel.offsetHeight, 240, Math.max(240, window.innerHeight - 16))
        panel.style.width = `${width}px`
        if (panel === popover) panel.style.height = `${height}px`
      }
      if (panel.dataset.moved !== 'true') continue
      const left = clamp(panel.getBoundingClientRect().left, 8, Math.max(8, window.innerWidth - panel.offsetWidth - 8))
      const top = clamp(panel.getBoundingClientRect().top, 8, Math.max(8, window.innerHeight - Math.min(panel.offsetHeight, window.innerHeight - 16) - 8))
      panel.style.left = `${left}px`
      panel.style.top = `${top}px`
    }
  }

  function applyPanelPositions(saved) {
    const positions = saved && typeof saved === 'object' ? saved : {}
    const panels = { popover, settings, dock, add: addMenu, grid: gridPanel }
    for (const [name, panel] of Object.entries(panels)) {
      const pos = positions[name]
      if (!pos) continue
      if (Number.isFinite(pos.width) && pos.width >= 280) {
        panel.style.width = `${pos.width}px`
        panel.dataset.sized = 'true'
      }
      if (name === 'popover' && Number.isFinite(pos.height) && pos.height >= 240) {
        panel.style.height = `${pos.height}px`
        panel.dataset.sized = 'true'
      }
      if (!Number.isFinite(pos.left) || !Number.isFinite(pos.top)) continue
      panel.dataset.moved = 'true'
      panel.style.right = 'auto'
      panel.style.bottom = 'auto'
      panel.style.transform = 'none'
      panel.style.left = `${pos.left}px`
      panel.style.top = `${pos.top}px`
    }
  }

  function savePanelPositions() {
    const positions = {}
    const panels = { popover, settings, dock, add: addMenu, grid: gridPanel }
    for (const [name, panel] of Object.entries(panels)) {
      if (panel.dataset.moved !== 'true' && panel.dataset.sized !== 'true') continue
      positions[name] = {
        left: Number.parseFloat(panel.style.left),
        top: Number.parseFloat(panel.style.top),
        width: panel.dataset.sized === 'true' ? panel.offsetWidth : undefined,
        height: panel === popover && panel.dataset.sized === 'true' ? panel.offsetHeight : undefined,
      }
    }
    chrome.storage.local.set({ panelPositions: positions }).catch(() => {})
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value))
  }

  function describe(el) {
    if (!el) return ''
    const id = el.id ? `#${el.id}` : ''
    const classes = [...el.classList].slice(0, 2).map((name) => `.${name}`).join('')
    return `${el.tagName.toLowerCase()}${id}${classes}`
  }

  function box(kind) {
    return h('div', { class: `box ${kind}`, hidden: true }, [
      h('span'),
      h('b', { class: 'drag-hint' }, [dragGrip(), 'Тяните']),
    ])
  }

  function dragGrip() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 10 10')
    svg.setAttribute('width', '10')
    svg.setAttribute('height', '10')
    svg.setAttribute('aria-hidden', 'true')
    for (const [cx, cy] of [[2, 2], [2, 5], [2, 8], [6, 2], [6, 5], [6, 8]]) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      dot.setAttribute('cx', String(cx))
      dot.setAttribute('cy', String(cy))
      dot.setAttribute('r', '1.15')
      dot.setAttribute('fill', 'currentColor')
      svg.append(dot)
    }
    return svg
  }

  function singleColor(value) {
    const text = value.trim()
    const hex = text.match(/^#([0-9a-f]{6})$/i)
    if (hex) return `#${hex[1].toLowerCase()}`
    const match = text.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i)
    if (!match) return null
    if (match[4] && match[4] !== '1' && match[4] !== '100%') return null
    const channel = (index) => Math.max(0, Math.min(255, Math.round(Number(match[index])))).toString(16).padStart(2, '0')
    return `#${channel(1)}${channel(2)}${channel(3)}`
  }

  function normalize(value) {
    return value.replace(/\s+/g, ' ').trim().toLowerCase()
  }

  function short(text) {
    const clean = text.replace(/\s+/g, ' ').trim()
    return clean.length > 160 ? `${clean.slice(0, 157)}…` : clean
  }

  function delay(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms))
  }

  function cursorIcon() {
    return icon('cursor')
  }

  function icon(name) {
    const paths = {
      cursor: 'M3.2 1.8 13 8.1 8.2 9.1 6.2 13.8 4.7 13.1 6.5 8.8 3.2 7.2Z',
      trash: 'M6 2.2h4l.4 1.3H13V5H3V3.5h2.6L6 2.2ZM4.3 6h1.1l.35 7h4.5l.35-7h1.1l-.45 8.2a.6.6 0 0 1-.6.6H5.35a.6.6 0 0 1-.6-.6L4.3 6Z',
      copy: 'M6 2h6.2c.7 0 1.3.6 1.3 1.3v6.4h-1.2V3.4H6V2ZM3.2 4.2h6.6c.7 0 1.3.6 1.3 1.3v6.6c0 .7-.6 1.3-1.3 1.3H3.2c-.7 0-1.3-.6-1.3-1.3V5.5c0-.7.6-1.3 1.3-1.3Zm0 1.2v6.6h6.6V5.4H3.2Z',
      plus: 'M7.35 2.4h1.3v4.95h4.95v1.3H8.65v4.95h-1.3V8.65H2.4v-1.3h4.95V2.4Z',
      grid: 'M2 2h5v5H2V2Zm7 0h5v5H9V2ZM2 9h5v5H2V9Zm7 0h5v5H9V9Z',
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 16 16')
    svg.setAttribute('width', '16')
    svg.setAttribute('height', '16')
    svg.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('fill', 'currentColor')
    path.setAttribute('d', paths[name] || '')
    svg.append(path)
    return svg
  }

  function h(tag, attrs = {}, children = []) {
    const node = document.createElement(tag)
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null) continue
      if (key === 'class') node.className = value
      else if (key === 'hidden') node.hidden = Boolean(value)
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value)
      else node.setAttribute(key, String(value))
    }
    for (const child of [].concat(children)) {
      if (child == null || child === false) continue
      node.append(child instanceof Node ? child : document.createTextNode(String(child)))
    }
    return node
  }
})()
