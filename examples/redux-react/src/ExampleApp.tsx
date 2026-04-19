import {
  PaneweaveLayout,
  type LayoutNode,
  type PanelDefinition,
} from 'paneweave'
import 'paneweave/styles.css'
import ReactMarkdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import { createReduxLayoutStore } from './reduxLayoutStore'
import readmeMarkdown from '../../../README.md?raw'
import licenseMarkdown from '../../../LICENSE?raw'

type PanelId =
  | 'map'
  | 'inspector'
  | 'layers'
  | 'console'
  | 'documentation'
  | 'license'

type AppContext = {
  documentName: string
}

const initialLayout: LayoutNode<PanelId> = {
  type: 'split',
  id: 'root',
  direction: 'vertical',
  ratio: 0.7,
  first: { type: 'leaf', id: 'map-pane', panelId: 'documentation' },
  second: {
    type: 'split',
    id: 'sidebar',
    direction: 'horizontal',
    ratio: 0.55,
    first: { type: 'leaf', id: 'inspector-pane', panelId: 'license' },
    second: { type: 'leaf', id: 'layers-pane', panelId: 'layers' },
  },
}

const { layoutStore } = createReduxLayoutStore({
  initialLayout,
  persistenceKey: 'paneweave-example-redux-react',
})

const panelDefinitions: readonly PanelDefinition<PanelId, AppContext>[] = [
  {
    id: 'map',
    label: 'Map',
    render: ({ context }) => (
      <div className="panel-content">
        <strong>{context.documentName}</strong>
        <p>Redux-backed paneweave layout state.</p>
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
            <tr><th>Type</th><td>Room</td></tr>
            <tr><th>Area</th><td>42.8 m2</td></tr>
            <tr><th>Material</th><td>Concrete</td></tr>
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
            <tr><th>Name</th><th>Visible</th></tr>
          </thead>
          <tbody>
            <tr><td>Walls</td><td>yes</td></tr>
            <tr><td>Doors</td><td>yes</td></tr>
            <tr><td>Furniture</td><td>no</td></tr>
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
        <pre>[info] redux adapter active\n[ok] layout actions wired</pre>
      </div>
    ),
  },
  {
    id: 'documentation',
    label: 'Documentation',
    render: () => (
      <div className="panel-content panel-markdown">
        <ReactMarkdown rehypePlugins={[rehypeRaw]}>{readmeMarkdown}</ReactMarkdown>
      </div>
    ),
  },
  {
    id: 'license',
    label: 'License',
    render: () => (
      <div className="panel-content panel-markdown">
        <ReactMarkdown rehypePlugins={[rehypeRaw]}>{licenseMarkdown}</ReactMarkdown>
      </div>
    ),
  },
]

export function ExampleApp() {
  return (
    <main className="app-shell">
      <header className="app-toolbar">
        <h1>paneweave redux example</h1>
        <p>Resize, split, switch panels, and refresh to verify persisted Redux state.</p>
      </header>
      <section className="layout-host">
        <PaneweaveLayout
          store={layoutStore}
          panelDefinitions={panelDefinitions}
          panelContext={{ documentName: 'Redux Demo Plan' }}
        />
      </section>
    </main>
  )
}
