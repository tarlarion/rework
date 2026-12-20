export function buildPrompt(payload) {
  const lines = [
    'Примени визуальные правки, которые пользователь сделал в браузере, к исходному коду этого проекта.',
    '',
    `Страница: ${payload.pageUrl || 'неизвестна'}`,
    `Заголовок: ${payload.pageTitle || 'без заголовка'}`,
    `Экран: ${payload.viewport.width}×${payload.viewport.height}, схема ${payload.colorScheme}.`,
    '',
    'Меняй перечисленные CSS-свойства, содержимое, новые элементы, удаления и порядок блоков.',
    'Если есть комментарий, выполни его. Без правок стилей делай только то, о чём просит комментарий.',
    'Сохрани способ стилизации, который уже используется у этого элемента: Tailwind, CSS modules, styled-components, обычный CSS или inline.',
    'Не меняй текст и атрибуты, если их нет в блоке содержимого. Не рефакторь соседний код.',
    'Область «компонент» меняет общий стиль всех экземпляров. Область «этот» меняет только указанный элемент.',
    'Подсказки React и Vue есть только в dev-сборке. Если файла нет в подсказке, ищи по селектору, классам и тексту.',
    'Если элемент не находится, остановись и напиши, что именно не нашёл. Не правь похожие блоки наугад.',
    'Не создавай markdown и не коммить .cursor/rework-inbox.json.',
    'В конце коротко перечисли изменённые файлы и свойства.',
    '',
  ]

  const comment = typeof payload.comment === 'string' ? payload.comment.trim() : ''
  if (comment) {
    lines.push('## Комментарий')
    lines.push(comment)
    const focus = payload.focus && typeof payload.focus === 'object' ? payload.focus : null
    if (focus?.selector) lines.push(`Выбранный элемент: ${focus.selector}`)
    if (focus?.component) lines.push(`Компонент: ${focus.component}`)
    if (focus?.text) lines.push(`Текст элемента: «${focus.text}»`)
    const moves = Array.isArray(payload.moves) ? payload.moves : []
    const hasEdits = payload.changes.length > 0 || (Array.isArray(payload.additions) && payload.additions.length > 0) || moves.length > 0
    lines.push(hasEdits
      ? 'Сначала примени перечисленные правки. Комментарий выполни дополнительно и не отменяй эти правки.'
      : 'Стили не менялись. Сделай только то, о чём просит комментарий, для выбранного элемента.')
    lines.push('')
  }

  payload.changes.forEach((change, index) => {
    lines.push(`## ${index + 1}. ${change.selector || change.tag || 'элемент'}`)
    if (change.tag) lines.push(`Тег: ${change.tag}`)
    if (change.id) lines.push(`id: ${change.id}`)
    if (change.classes.length) lines.push(`Классы: ${change.classes.join(' ')}`)
    if (change.text) lines.push(`Текст: «${change.text}»`)
    const attrs = Object.entries(change.attributes)
    if (attrs.length) {
      lines.push(`Атрибуты: ${attrs.map(([key, value]) => `${key}="${value}"`).join(' ')}`)
    }
    change.framework.forEach((hint) => {
      const place = [hint.file, hint.line].filter(Boolean).join(':')
      const name = hint.name || hint.framework
      lines.push(`Компонент: ${name}${place ? ` — ${place}` : ''}`)
    })
    if (change.removed) {
      lines.push('Действие: удали этот элемент из разметки. Не скрывай его через display и не трогай соседние элементы.')
    } else if (change.scope === 'instance') {
      lines.push('Область: только этот элемент. Не меняй общий класс, если от этого изменятся другие экземпляры.')
    } else if (change.instances > 1) {
      lines.push(`Область: компонент. Таких элементов на странице: ${change.instances}. Меняй общий класс, стиль или токен.`)
    } else {
      lines.push('Область: компонент. На странице он один, правь общий стиль компонента.')
    }
    if (change.html) {
      lines.push('Фрагмент:')
      lines.push(change.html)
    }
    if (change.edits?.length) {
      lines.push('Правки:')
      change.edits.forEach((edit) => {
        lines.push(`- ${edit.property}: ${edit.from || '∅'} → ${edit.to}`)
      })
    }
    const content = Array.isArray(change.content) ? change.content : []
    if (content.length) {
      lines.push('Содержимое:')
      content.forEach((item) => {
        const label = { text: 'Текст', value: 'Значение', placeholder: 'Подсказка', alt: 'Описание', src: 'Источник', href: 'Ссылка', 'aria-label': 'Подпись', title: 'Заголовок' }[item.name] || item.name
        lines.push(`- ${label}: «${item.from || ''}» → «${item.to || ''}»`)
      })
      lines.push('Поменяй это в тексте, атрибуте или данных компонента.')
    }
    lines.push('')
  })

  const additions = Array.isArray(payload.additions) ? payload.additions : []
  if (additions.length) {
    lines.push('## Новые элементы')
    lines.push('Создай их в исходном коде в той же разметке, что уже используется у якоря.')
    lines.push('Не копируй data-rework-add и другие служебные атрибуты.')
    additions.forEach((item, index) => {
      const place = item.position === 'inside' ? 'внутрь якоря, последним ребёнком' : 'сразу после якоря'
      const name = { text: 'Текст', button: 'Кнопка', block: 'Блок', image: 'Картинка', duplicate: 'Дублировать', component: 'Компонент' }[item.kind] || 'Элемент'
      lines.push(`### ${index + 1}. ${name} — ${place}`)
      if (item.anchorSelector) lines.push(`Якорь: ${item.anchorSelector}`)
      if (item.anchor?.component) lines.push(`Компонент якоря: ${item.anchor.component}`)
      if (item.anchor?.text) lines.push(`Текст якоря: «${item.anchor.text}»`)
      if (item.kind === 'component') {
        lines.push(`Компонент: ${item.component || 'без имени'}${item.file ? ` — ${item.file}` : ''}`)
        lines.push('Вставь этот компонент проекта. Не копируй сырой HTML и data-rework-add.')
      } else if (item.kind === 'duplicate') lines.push('Скопируй элемент или компонент якоря вместе с содержимым и стилем.')
      else if (item.tag) lines.push(`Тег: ${item.tag}`)
      if (item.kind !== 'duplicate' && item.kind !== 'component' && item.text) lines.push(`Текст: «${item.text}»`)
      if (item.kind !== 'component' && item.html) {
        lines.push('Фрагмент:')
        lines.push(item.html)
      }
      lines.push('')
    })
  }

  const moves = Array.isArray(payload.moves) ? payload.moves : []
  if (moves.length) {
    lines.push('## Порядок')
    lines.push('Переставь эти элементы в разметке. Не копируй их и не создавай новые.')
    lines.push('Ищи элемент, родителя и соседа по тексту, классам и компоненту. Селектор только подсказка: порядковый номер мог измениться.')
    lines.push('Это один конкретный экземпляр. Не меняй порядок в других копиях компонента.')
    lines.push('Родитель ниже — новое место. Если элемент был в другом родителе, перенеси его внутрь этого.')
    moves.forEach((item, index) => {
      const name = moveLabel(item.element)
      const parent = moveLabel(item.parent)
      lines.push(`### ${index + 1}. ${name}`)
      lines.push(`Родитель: ${parent}`)
      if (item.place === 'before' && item.before) lines.push(`Поставь сразу перед: ${moveLabel(item.before)}`)
      else lines.push('Поставь последним внутри родителя.')
      if (item.fromSelector) lines.push(`Где был: ${item.fromSelector}`)
      lines.push('')
    })
  }

  return lines.join('\n')
}

function moveLabel(item) {
  if (!item || typeof item !== 'object') return 'элемент'
  const tag = item.tag || 'элемент'
  const classes = Array.isArray(item.classes) && item.classes.length ? `.${item.classes.slice(0, 2).join('.')}` : ''
  const text = item.text ? ` «${item.text}»` : ''
  const component = item.component ? `, компонент ${item.component}` : ''
  return `${tag}${classes}${text}${component}`
}
