const DEFAULT_BRIDGE = 'http://127.0.0.1:47321'
const projectInput = document.querySelector('#project')
const bridgeInput = document.querySelector('#bridge')
const status = document.querySelector('#status')
const form = document.querySelector('#settings')

const stored = await chrome.storage.local.get({
  bridgeUrl: DEFAULT_BRIDGE,
  projectPath: '',
})

projectInput.value = stored.projectPath || ''
bridgeInput.value = stored.bridgeUrl || DEFAULT_BRIDGE

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const projectPath = projectInput.value.trim()
  const bridgeUrl = bridgeInput.value.trim() || DEFAULT_BRIDGE
  bridgeInput.value = bridgeUrl
  await chrome.storage.local.set({ projectPath, bridgeUrl })
  status.textContent = 'Сохранено'
})
