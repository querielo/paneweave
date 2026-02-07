# paneweave

Reusable React split-pane layout toolkit for applications that need persistent, nested panel layouts without baking app-specific content into the layout engine.

## What It Provides

- Recursive split-tree layout model
- Registry-driven panels
- Resize handles with nested split support
- Corner-handle split creation and collapse behavior
- Optional persisted layout state via Zustand
- Package-owned CSS entrypoint at `paneweave/styles.css`

## Why The Name

`paneweave` reflects how the library composes UI panes into a woven, recursive split tree.

## Installation

Install the package and import its stylesheet in the consuming app.

```ts
import 'paneweave/styles.css'
import { PaneweaveLayout, type LayoutNode, type PanelDefinition } from 'paneweave'
import { createLayoutStore } from 'paneweave/zustand'
```

## Consumer Example

```tsx
import 'paneweave/styles.css'
import {
  PaneweaveLayout,
  type LayoutNode,
  type PanelDefinition,
} from 'paneweave'
import { createLayoutStore } from 'paneweave/zustand'

type PanelId = 'canvas' | 'inspector' | 'assets'

type AppContext = {
  projectName: string
}

const initialLayout: LayoutNode<PanelId> = {
  type: 'split',
  id: 'root',
  direction: 'vertical',
  ratio: 0.7,
  first: { type: 'leaf', id: 'canvas-pane', panelId: 'canvas' },
  second: {
    type: 'split',
    id: 'sidebar',
    direction: 'horizontal',
    ratio: 0.5,
    first: { type: 'leaf', id: 'inspector-pane', panelId: 'inspector' },
    second: { type: 'leaf', id: 'assets-pane', panelId: 'assets' },
  },
}

const layoutStore = createLayoutStore({
  initialLayout,
  persistence: {
    storageKey: 'my-app-layout',
  },
})

const panelDefinitions: readonly PanelDefinition<PanelId, AppContext>[] = [
  {
    id: 'canvas',
    label: 'Canvas',
    render: ({ context }) => <div>Canvas for {context.projectName}</div>,
  },
  {
    id: 'inspector',
    label: 'Inspector',
    render: () => <div>Inspector</div>,
  },
  {
    id: 'assets',
    label: 'Assets',
    render: () => <div>Assets</div>,
  },
]

export function ExampleApp() {
  return (
    <PaneweaveLayout
      store={layoutStore}
      panelDefinitions={panelDefinitions}
      panelContext={{ projectName: 'Demo' }}
    />
  )
}
```

## Near-Zero Collision Mode (AI Recipe)

If you host multiple UI libraries on one page and want near-zero class collision risk, use a unique class prefix per app/shell.

`PaneweaveLayout` supports:

- `classNamePrefix`: custom DOM class prefix for all internal nodes.
- `includeDefaultClassNames`: include `paneweave-layout-*` classes in addition to your custom prefix.

Example:

```tsx
<PaneweaveLayout
  store={layoutStore}
  panelDefinitions={panelDefinitions}
  panelContext={ctx}
  classNamePrefix="acme-paneweave-7f3a"
  includeDefaultClassNames={false}
/>
```

AI implementation guidance:

1. Generate a unique, stable prefix per product shell (example: `acme-paneweave-7f3a`).
2. Pass that prefix through `classNamePrefix` on every `PaneweaveLayout` instance.
3. Set `includeDefaultClassNames={false}` in strict-isolation deployments.
4. Keep theme overrides on instance root class (or wrapper) using `--pw-*` tokens.
5. If legacy overrides rely on `paneweave-layout-*`, temporarily set `includeDefaultClassNames={true}` during migration.

Optional helper:

```ts
import { createPaneweaveDomClassNames } from 'paneweave'

const classes = createPaneweaveDomClassNames({
  classNamePrefix: 'acme-paneweave-7f3a',
  includeDefaultClassNames: false,
})
```

## Examples

Standalone example projects live in `examples/`.

- `examples/basic-react`: Vite + React + TypeScript sample that consumes the library source and demonstrates persisted nested layouts.

Run it with:

```bash
cd examples/basic-react
npm install
npm run dev
```

## Contributor Notes

- Agent/contributor quickstart and task routing: `AI_GUIDE.md`
- Repo-level guardrails for coding agents: `CLAUDE.md`

## API Summary

- `PaneweaveLayout`: top-level React component that renders the nested split tree.
- `createLayoutStore`: creates the Zustand store used by the layout component.
- `LayoutNode`, `LayoutLeaf`, `LayoutSplit`: generic tree types for serialized layout state.
- `PanelDefinition`: registry record containing the panel id, label, optional className, and renderer.
- `findFirstLeafByPanelId`, `findRightResizeSplit`, `findTopResizeSplit`, `findSplitNode`: helper utilities for advanced consumers.

## Persistence

Persistence is optional. When provided, the package stores only the `layout` tree and leaves the storage key up to the consumer.

```ts
const store = createLayoutStore({
  initialLayout,
  persistence: {
    storageKey: 'dashboard-layout',
    storage: window.localStorage,
  },
})
```

## Styling

Import `paneweave/styles.css` and provide theme variables such as `--accent`, `--panel-bg`, and `--panel-border` in the consuming app.

The package is style-agnostic by design:

- No global `:root` theme injection.
- Tokens are scoped per instance on `.paneweave-layout-root`.
- Internal tokens use `--pw-*` names and still accept legacy aliases (`--accent`, `--panel-bg`, etc.).

Example per-layout override:

```css
.my-layout {
  --pw-root-background: transparent;
  --pw-panel-bg: #111827;
  --pw-panel-bg-alt: #0b1220;
  --pw-panel-border: #334155;
  --pw-panel-text: #e5e7eb;
  --pw-accent: #22d3ee;
}
```