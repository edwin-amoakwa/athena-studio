# Athena Chat Widget

An embeddable chat widget that lets visitors on any third-party website ask questions against
one organisation's Athena knowledge base. Framework-agnostic, ~11kb minified, zero runtime
dependencies, rendered in Shadow DOM so host-page CSS can neither leak in nor be broken.

## Embedding

The host page supplies a `<div>`; the widget renders a button into it, and clicking opens an
overlay chat dialog.

```html
<div data-athena-widget
     data-application-id="YOUR-APPLICATION-ID"
     data-context-params='{"page":"pricing","locale":"en-US"}'></div>
<script src="https://athena.statelyhub.com/widget/athena-widget.js" defer></script>
```

The bundle is served from the Athena Studio deployment, so embedding sites link to it rather
than vendoring a copy that drifts out of date.

**In a SPA** (Angular/React/Vue), the `data-*` auto-init will not fire: it scans at
`DOMContentLoaded`, before the framework has rendered the target. Use `init()` from a
post-render lifecycle hook instead — see the `astra-erp` navbar for a working example.

### Three ways to bind

**1. `target` — the widget renders its own button into your element.**

```js
const chat = window.AthenaWidget.init({
  applicationId: 'YOUR-APPLICATION-ID',
  target: '#athena-chat',          // CSS selector or HTMLElement
  contextParams: { plan: 'pro' },
});
```

**2. `trigger` — your own UI element opens the chat.** Any element works: a button, link,
icon, menu item, or a plain `div`/`span`. The widget renders no button of its own; it just
toggles the window when that element is clicked.

```js
window.AthenaWidget.init({
  applicationId: 'YOUR-APPLICATION-ID',
  trigger: '#my-help-link',        // CSS selector or HTMLElement
});
```

The trigger gets `aria-haspopup="dialog"` and an `aria-expanded` that tracks the window. If
it is not already an interactive element, it also gets `role="button"`, `tabindex="0"`, and
Enter/Space handling, so a `div` trigger stays keyboard- and screen-reader-accessible.
`destroy()` removes the listeners and every attribute the widget added.

**3. Headless — no `target`, no `trigger`.** You drive the returned handle from wherever you
like: a click handler, a keyboard shortcut, a router event.

```js
const chat = window.AthenaWidget.init({ applicationId: 'YOUR-APPLICATION-ID' });
myButton.addEventListener('click', () => chat.open());
```

Every mode returns the same handle:

```js
chat.open();
chat.close();
chat.toggle();
chat.isOpen();                      // boolean
chat.setContextParams({ plan: 'enterprise' });
chat.destroy();
```

## Configuration

| Option | Data attribute | Default | Purpose |
|---|---|---|---|
| `applicationId` **(required)** | `data-application-id` | — | Which organisation's knowledge base to query |
| `contextParams` | `data-context-params` (JSON) | `{}` | Opaque object forwarded with every request |
| `target` | (the marked element) | — | Element to render the widget's own button into (`init()` only) |
| `trigger` | *(JS only)* | — | Any existing element whose click toggles the chat; no widget button is rendered |
| `buttonText` | `data-button-text` | `Ask Athena` | Toggle button text |
| `windowTitle` | `data-window-title` | `Ask Athena` | Chat window header |
| `welcomeMessage` | `data-welcome-message` | (short default) | Empty-state text |
| `placeholder` | `data-placeholder` | `Ask a question…` | Input placeholder |
| `accentColor` | `data-accent-color` | `#4338ca` | Accent colour for button, header and bubbles |
| `useMemory` | `data-use-memory` | `false` | Opt in to the backend's per-user memory |
| `apiBaseUrl` | *(JS only, by design)* | `https://api.athena.statelyhub.com/api` | Backend override for local/dev |

`apiBaseUrl` has no data attribute deliberately: an embedder's HTML must not be able to
redirect chat traffic to an arbitrary host.

A missing `applicationId` renders nothing (never breaks host layout) and logs an error.
Malformed `data-context-params` logs an error but the widget still mounts and works.

## Window behaviour

The chat opens as a **non-modal floating window**: there is no backdrop, and the host page stays
scrollable and clickable while it is open.

- **Drag** it anywhere by its header; it is clamped to stay within the viewport.
- **Expand** with the header's ⤢ button to snap to near-full-screen, and ⤡ to restore the previous
  position and size.
- **Resize** from the bottom-right grip (native CSS resize).
- Position, size and expanded state persist for the visitor in `sessionStorage`, and are re-clamped
  if the window is later made smaller.
- Escape closes it and focus returns to the button.
- Below 640px it is always full-screen, with drag and resize disabled.

It renders in a `position: fixed` container at the maximum z-index rather than the browser's top
layer — the trade-off for being non-modal. A host page using an equally extreme z-index could in
principle sit above it, which is rare.

## API contract

`POST {apiBaseUrl}/ask`, no `Authorization` header — the backend's `ChatResource` is
`@Secured(optional = true)` and falls back to the body's `applicationId` when no JWT is present.

```json
{
  "question": "…",
  "applicationId": "…",
  "userId": "uuid, localStorage, sticky across sessions",
  "sessionId": "uuid, sessionStorage, fresh per tab",
  "useContext": true,
  "useMemory": false,
  "debug": false,
  "contextParams": {}
}
```

Response: `{ "answer": "…" }`. Requests time out after 120s, matching the server's own Ollama
read timeout — a cold model load alone can take ~25s.

`contextParams` is currently **inert server-side**: the backend's `ChatRequest` has no field for
it, so Jakarta JSON-B ignores it. The widget sends it anyway so it starts working the moment the
backend adds the field.

Message text is always rendered with `textContent`, never `innerHTML` — answers are untrusted
model output landing on someone else's page.

## Development

```bash
npm install          # inside widget/
npm run build        # ../public/widget/athena-widget.js (iife) + .esm.js
npm run watch        # rebuild on change, with sourcemaps
npm run typecheck    # tsc --noEmit (esbuild does not type-check)
npm run demo         # build + serve demo/ on http://localhost:4301
node demo/dev-server.mjs --stub   # same, but stub /ask locally for offline work
```

The bundles are built into the Angular app's `public/widget/` (gitignored, generated). That one
location covers both modes: `ng serve` exposes them at `/widget/athena-widget.js`, and `ng build`
copies them into `dist/athena-studio/browser/widget/` through the existing assets glob — no copy
step. From the repo root, `npm run build` builds the widget first, then the Angular app.
`npm run build:widget` and `npm run demo:widget` skip the Angular build.

The demo page takes `?appId=<uuid>` and an optional `&api=<base-url>`, e.g.
`http://localhost:4301/?appId=REAL-ID` to hit production, or
`?appId=demo&api=http://localhost:4301` against the `--stub` server.

## Manual verification checklist

- Button renders inside the target div, unaffected by aggressive host-page CSS.
- Window opens above host content, including from inside an `overflow:hidden` clipped container.
- Drag by the header, expand/restore, and corner-resize all work; geometry survives a reload.
- Escape closes it; focus returns to the button; `aria-expanded` tracks state.
- Question → loading holds through a real cold-start generation → answer bubble; autoscroll works.
- Enter sends, Shift+Enter newlines, a second submit is blocked while one is in flight.
- Failure (unreachable `apiBaseUrl` or 5xx) shows an error bubble, not a stuck spinner.
- Reload keeps the transcript; `sessionId` is stable per tab, `userId` across tabs.
- Missing `applicationId` renders nothing + logs; malformed `contextParams` logs but still works.
- Below 640px the dialog is full-screen.
