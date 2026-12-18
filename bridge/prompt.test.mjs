import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPrompt } from './prompt.mjs'
import { PayloadError, validatePayload } from './validate.mjs'

const payload = {
  projectPath: '/tmp/app',
  pageUrl: 'http://localhost:3000/',
  pageTitle: 'Home',
  colorScheme: 'light',
  viewport: { width: 1440, height: 900 },
  changes: [{
    selector: 'button.buy',
    tag: 'button',
    id: '',
    classes: ['buy'],
    text: 'Купить',
    html: '<button class="buy">Купить</button>',
    attributes: { type: 'button' },
    framework: [{ framework: 'react', name: 'BuyButton', file: 'src/BuyButton.tsx', line: 12 }],
    instances: 4,
    scope: 'component',
    edits: [{ property: 'color', from: 'rgb(0, 0, 0)', to: '#e10600' }],
  }],
}

test('prompt names the element, file and property', () => {
  const prompt = buildPrompt(payload)
  assert.match(prompt, /button\.buy/)
  assert.match(prompt, /BuyButton — src\/BuyButton\.tsx:12/)
  assert.match(prompt, /color: rgb\(0, 0, 0\) → #e10600/)
  assert.match(prompt, /Область: компонент/)
  assert.match(prompt, /Таких элементов на странице: 4/)
  assert.match(prompt, /Не правь похожие блоки наугад/)
})

test('prompt keeps a single element off the shared component', () => {
  const prompt = buildPrompt({
    ...payload,
    changes: [{ ...payload.changes[0], scope: 'instance' }],
  })
  assert.match(prompt, /Область: только этот элемент/)
})

test('validate keeps a visual edit and drops a bad property', () => {
  const result = validatePayload({
    ...payload,
    changes: [{
      ...payload.changes[0],
      edits: [
        { property: 'font-size', from: '16px', to: '20px' },
        { property: 'color;background', from: 'red', to: 'blue' },
      ],
    }],
  })
  assert.equal(result.changes.length, 1)
  assert.deepEqual(result.changes[0].edits, [{ property: 'font-size', from: '16px', to: '20px' }])
})

test('prompt describes an added element', () => {
  const prompt = buildPrompt({
    ...payload,
    changes: [],
    additions: [{
      id: 'rw1',
      kind: 'button',
      position: 'after',
      anchorSelector: 'button.buy',
      tag: 'button',
      text: 'Кнопка',
      html: '<button>Кнопка</button>',
      anchor: { component: 'BuyButton', text: 'Купить' },
    }],
  })
  assert.match(prompt, /Новые элементы/)
  assert.match(prompt, /Кнопка — сразу после якоря/)
  assert.match(prompt, /Компонент якоря: BuyButton/)
})

test('validate accepts an added element without style edits', () => {
  const result = validatePayload({
    projectPath: '/tmp/app',
    changes: [],
    additions: [{ kind: 'text', position: 'inside', anchorSelector: 'main', tag: 'p', text: 'Новый текст' }],
  })
  assert.equal(result.changes.length, 0)
  assert.equal(result.additions[0].kind, 'text')
  assert.equal(result.additions[0].position, 'inside')
})

test('prompt asks to delete a removed element', () => {
  const prompt = buildPrompt({
    ...payload,
    changes: [{ ...payload.changes[0], removed: true, edits: [] }],
  })
  assert.match(prompt, /удали этот элемент из разметки/)
  assert.doesNotMatch(prompt, /Область: компонент/)
})

test('validate keeps a removal without style edits', () => {
  const result = validatePayload({
    ...payload,
    changes: [{ ...payload.changes[0], removed: true, edits: [] }],
  })
  assert.equal(result.changes.length, 1)
  assert.equal(result.changes[0].removed, true)
})

test('validate rejects an empty rework', () => {
  assert.throws(() => validatePayload({ projectPath: '/tmp/app', changes: [] }), PayloadError)
})
