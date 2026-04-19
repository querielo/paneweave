import {
  PaneweaveLayout,
  type LayoutNode,
  type PanelDefinition,
} from 'paneweave'
import { memo } from 'react'
import 'paneweave/styles.css'
import ReactMarkdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import { createVanillaLayoutStore } from './vanillaLayoutStore'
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

const markdownRehypePlugins = [rehypeRaw]

const MarkdownPanel = memo(function MarkdownPanel({ content }: { content: string }) {
  return (
    <div className="panel-content panel-markdown">
      <ReactMarkdown rehypePlugins={markdownRehypePlugins}>{content}</ReactMarkdown>
    </div>
  )
})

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

const layoutStore = createVanillaLayoutStore({
  initialLayout,
  persistenceKey: 'paneweave-example-vanilla-react',
})

const panelDefinitions: readonly PanelDefinition<PanelId, AppContext>[] = [
  {
    id: 'map',
    label: 'Map',
    render: ({ context }) => (
      <div className="panel-content">
        <strong>{context.documentName}</strong>
        <p>Custom store adapter using only React subscriptions.</p>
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
        <pre>[info] vanilla adapter active\n[ok] no external state library used</pre>
      </div>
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
        <h1>paneweave vanilla store example</h1>
        <p>No Zustand. No Redux. Just a custom LayoutStore adapter.</p>
      </header>
      <section className="layout-host">
        <PaneweaveLayout
          store={layoutStore}
          panelDefinitions={panelDefinitions}
          panelContext={{ documentName: 'Vanilla Demo Plan' }}
        />
      </section>
    </main>
  )
}
