# Rework setup

Instructions for an agent setting this repository up on a new machine. Follow the steps in order. Do not invent secrets, and do not create `bridge/.env` until the user pastes a real key.

## What this is

Rework is a Chrome extension plus a local Node bridge.

- The extension overlays any page. The user selects an element, edits visual properties, reorders blocks, and can turn on CSS grid lines for the selected element.
- The Rework button sends those edits to a Cursor agent, which applies them in the target project’s source.
- UI copy in the extension is Russian. The button label stays `Rework`.

## Layout

- `extension/` — unpacked Manifest V3 extension. Load this folder in Chrome. There is no build step.
- `bridge/server.mjs` — local HTTP bridge. Binds to `127.0.0.1`.
- `bridge/prompt.mjs` — prompt sent to the agent.
- `bridge/validate.mjs` — request validation.
- `bridge/prompt.test.mjs` — tests.

## Install

Requires Node.js 20 or newer.

```bash
npm install
npm test
npm run bridge
```

The bridge listens on `http://127.0.0.1:47321` unless `REWORK_PORT` is set.

## Chrome

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Choose “Load unpacked” and select the `extension/` directory.
4. After any change under `extension/`, click Reload on that card, then reload the page being edited.

The extension stores the target project path and the bridge URL in `chrome.storage`. Set the project path from the Rework settings panel to an absolute folder that contains the site’s source. The default bridge URL is `http://127.0.0.1:47321`.

## API key

The key comes from the Cursor dashboard, under Integrations. It is read from the environment or from `bridge/.env` if that file exists.

```bash
CURSOR_API_KEY=cursor_...
```

Optional:

```bash
REWORK_PORT=47321
REWORK_MODEL=composer-2.5
REWORK_PROJECT=/absolute/path/to/the/site
```

`bridge/.env` is gitignored. Do not commit it. Do not create it with a placeholder key.

Without `CURSOR_API_KEY`, Rework still accepts the request and writes `.cursor/rework-inbox.json` inside the target project. It does not call the agent. Tell the user to add the key and press Rework again.

## How a request is applied

1. The extension posts the current edits to the bridge.
2. The bridge checks the payload, then calls `@cursor/sdk` `Agent.prompt`.
3. The agent runs with `local.cwd` set to the project path and `settingSources: ['project']`.
4. The default model is `composer-2.5`.
5. Only one job runs at a time. A second request while one is running returns HTTP 409.

The prompt must change the project’s source. Computed colors such as `rgb(...)` are hints: find the real token or rule, and do not paste the computed value back as the source of truth.

## Editing behavior the agent should preserve

- Live preview writes inline styles on the page. After a successful Rework, those edits clear, but the inline styles stay until the page reloads.
- Default scope is the component. A single instance is used when the user picks “Элемент”, when several elements are selected, or when a block is moved.
- Text fields appear only on the element whose own child is text, not on outer wrappers.
- Width and height fields show the unit from the stylesheet (`%`, `vh`, `vw`, `px`, `em`, `rem`) when that rule can be read. Otherwise they show the computed pixel value.
- The grid button draws CSS grid lines for the selected grid only. If that element is a grid, the panel edits column count, row size, and gap.
- Moves are instance-only. Find the block by text, classes, and component. Selectors are hints.

## Checks

```bash
node --check extension/content.js
npm test
```
