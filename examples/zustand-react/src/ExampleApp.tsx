import {
  PaneweaveLayout,
  type LayoutNode,
  type PanelDefinition,
} from 'paneweave'
import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import { createLayoutStore } from './zustand'
import 'paneweave/styles.css'
import readmeMarkdown from '../../../README.md?raw'
import licenseMarkdown from '../../../LICENSE?raw'

type PanelId =
  | 'map'
  | 'inspector'
  | 'layers'
  | 'console'
  | 'nested'
  | 'documentation'
  | 'license'

type AppContext = {
  documentName: string
}

const layerRows = [
  { name: 'Walls', visible: 'yes', items: 142 },
  { name: 'Doors', visible: 'yes', items: 24 },
  { name: 'Windows', visible: 'yes', items: 36 },
  { name: 'Furniture', visible: 'no', items: 87 },
]

const inspectorRows = [
  { key: 'Type', value: 'Room Boundary' },
  { key: 'Area', value: '42.8 m2' },
  { key: 'Perimeter', value: '31.6 m' },
  { key: 'Material', value: 'Concrete' },
]

const consoleLogs = [
  '[info] project synced in 184ms',
  '[warn] one symbol uses fallback font',
  '[info] snapping grid: 0.25m',
  '[ok] export pipeline healthy',
]

const sampleSeries = [18, 24, 22, 30, 27, 35, 40, 37, 46, 51, 49, 56]
const markdownRehypePlugins = [rehypeRaw]

const MarkdownPanel = memo(function MarkdownPanel({ content }: { content: string }) {
  return (
    <div className="panel-content panel-markdown">
      <ReactMarkdown rehypePlugins={markdownRehypePlugins}>{content}</ReactMarkdown>
    </div>
  )
})

function MiniPlot({ values }: { values: number[] }) {
  const width = 220
  const height = 72
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = Math.max(max - min, 1)
  const points = values
    .map((value, index) => {
      const x = (index / Math.max(values.length - 1, 1)) * (width - 8) + 4
      const y = height - ((value - min) / range) * (height - 10) - 5
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg className="mini-plot" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="trend plot">
      <polyline className="mini-plot-line" points={points} />
    </svg>
  )
}

const initialLayout: LayoutNode<PanelId> = {
  type: 'split',
  id: 'root',
  direction: 'vertical',
  ratio: 0.72,
  first: { type: 'leaf', id: 'map-pane', panelId: 'documentation' },
  second: {
    type: 'split',
    id: 'right-stack',
    direction: 'horizontal',
    ratio: 0.55,
    first: { type: 'leaf', id: 'inspector-pane', panelId: 'license' },
    second: {
      type: 'split',
      id: 'lower-right-stack',
      direction: 'horizontal',
      ratio: 0.6,
      first: { type: 'leaf', id: 'layers-pane', panelId: 'layers' },
      second: { type: 'leaf', id: 'console-pane', panelId: 'console' },
    },
  },
}

const layoutStore = createLayoutStore({
  initialLayout,
  persistence: {
    storageKey: 'paneweave-example-zustand-react',
  },
})

// ── Nested layout (lives inside the 'nested' panel) ───────────────────────
type NestedPanelId = 'preview' | 'timeline'

const nestedInitialLayout: LayoutNode<NestedPanelId> = {
  type: 'split',
  id: 'nested-root',
  direction: 'horizontal',
  ratio: 0.6,
  first: { type: 'leaf', id: 'nested-preview', panelId: 'preview' },
  second: { type: 'leaf', id: 'nested-timeline', panelId: 'timeline' },
}

const nestedLayoutStore = createLayoutStore<NestedPanelId>({
  initialLayout: nestedInitialLayout,
  persistence: { storageKey: 'paneweave-example-nested' },
})

const nestedPanelDefinitions: readonly PanelDefinition<NestedPanelId, AppContext>[] = [
  {
    id: 'preview',
    label: 'Preview',
    render: () => (
      <div className="panel-content">
        <img
          className="panel-image"
          src="https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=1200&q=80"
          alt="architectural model"
        />
      </div>
    ),
  },
  {
    id: 'timeline',
    label: 'Timeline',
    render: () => (
      <div className="panel-content">
        <MiniPlot values={[4, 7, 9, 8, 13, 11, 16, 14]} />
        <table className="data-table">
          <thead>
            <tr>
              <th>Frame</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>120</td><td>camera tilt</td></tr>
            <tr><td>240</td><td>door open</td></tr>
            <tr><td>360</td><td>light fade</td></tr>
          </tbody>
        </table>
      </div>
    ),
  },
]

const panelDefinitions: readonly PanelDefinition<PanelId, AppContext>[] = [
  {
    id: 'map',
    label: 'Map',
    render: () => (
      <div className="panel-content">
        <img
          className="panel-image"
          src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1400&q=80"
          alt="city grid map"
        />
        <div className="stats-grid">
          <div className="stat-card"><strong>Rooms</strong><span>28</span></div>
          <div className="stat-card"><strong>Open Issues</strong><span>6</span></div>
          <div className="stat-card"><strong>Last Save</strong><span>09:14</span></div>
        </div>
      </div>
    ),
  },
  {
    id: 'inspector',
    label: 'Inspector',
    render: () => (
      <div className="panel-content">
        <table className="data-table">
          <tbody>
            {inspectorRows.map((row) => (
              <tr key={row.key}>
                <th>{row.key}</th>
                <td>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: 'layers',
    label: 'Layers',
    render: () => (
      <div className="panel-content">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Visible</th>
              <th>Items</th>
            </tr>
          </thead>
          <tbody>
            {layerRows.map((row) => (
              <tr key={row.name}>
                <td>{row.name}</td>
                <td>{row.visible}</td>
                <td>{row.items}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: 'console',
    label: 'Console',
    render: () => (
      <div className="panel-content">
        <MiniPlot values={sampleSeries} />
        <pre className="console-log">{consoleLogs.join('\n')}</pre>
      </div>
    ),
  },
  {
    id: 'nested',
    label: 'Nested Layout',
    render: ({ context }) => (
      <PaneweaveLayout
        store={nestedLayoutStore}
        panelDefinitions={nestedPanelDefinitions}
        panelContext={context}
      />
    ),
  },
  {
    id: 'documentation',
    label: 'Documentation',
    render: () => <MarkdownPanel content={readmeMarkdown} />,
  },
  {
    id: 'license',
    label: 'License',
    render: () => <MarkdownPanel content={licenseMarkdown} />,
  },
]

export function ExampleApp() {
  return (
    <main className="app-shell">
      <header className="app-toolbar">
        <h1>paneweave zustand example</h1>
        <p>Drag split handles, switch panel types, and refresh to verify persistence.</p>
      </header>
      <section className="layout-host">
        <PaneweaveLayout
          store={layoutStore}
          panelDefinitions={panelDefinitions}
          panelContext={{ documentName: 'Demo Plan' }}
        />
      </section>
    </main>
  )
}
