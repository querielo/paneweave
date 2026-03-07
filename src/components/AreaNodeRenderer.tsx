import type { ReactNode } from 'react'
import type { PaneweaveDomClassNames } from '../domClassNames.js'
import type { LayoutStore } from '../store.js'
import type { LayoutNode, PanelDefinition } from '../types.js'
import { AreaView } from './AreaView.js'
import { SplitView } from './SplitView.js'

/** Props consumed by `AreaNodeRenderer`. */
interface AreaNodeRendererProps<TPanelId extends string, TContext> {
  node: LayoutNode<TPanelId>
  store: LayoutStore<TPanelId>
  panelDefinitions: readonly PanelDefinition<TPanelId, TContext>[]
  panelMap: Map<TPanelId, PanelDefinition<TPanelId, TContext>>
  panelContext: TContext
  domClassNames: PaneweaveDomClassNames
}

/**
 * Recursively renders a layout node as either an `<AreaView>` (leaf) or a `<SplitView>` (split).
 */
export function AreaNodeRenderer<TPanelId extends string, TContext>({
  node,
  store,
  panelDefinitions,
  panelMap,
  panelContext,
  domClassNames,
}: AreaNodeRendererProps<TPanelId, TContext>) {
  const renderNode = (nextNode: LayoutNode<TPanelId>): ReactNode => (
    <AreaNodeRenderer
      node={nextNode}
      store={store}
      panelDefinitions={panelDefinitions}
      panelMap={panelMap}
      panelContext={panelContext}
      domClassNames={domClassNames}
    />
  )

  if (node.type === 'leaf') {
    return (
      <AreaView
        area={node}
        store={store}
        panelDefinitions={panelDefinitions}
        panelMap={panelMap}
        panelContext={panelContext}
        domClassNames={domClassNames}
      />
    )
  }

  return <SplitView split={node} store={store} renderNode={renderNode} domClassNames={domClassNames} />
}
