import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  createPaneweaveDomClassNames,
  type PaneweaveDomClassNames,
  type PaneweaveDomClassOptions,
} from '../domClassNames.js'
import type { LayoutStore } from '../store.js'
import type { CornerHandleIconMap, CornerHandlePosition, CornerHandlePositionConfig, PanelDefinition } from '../types.js'
import { AreaNodeRenderer } from './AreaNodeRenderer.js'

/** Props for the `<PaneweaveLayout>` component. */
export interface PaneweaveLayoutProps<TPanelId extends string, TContext> {
  store: LayoutStore<TPanelId>
  panelDefinitions: readonly PanelDefinition<TPanelId, TContext>[]
  panelContext: TContext
  className?: string
  classNamePrefix?: PaneweaveDomClassOptions['classNamePrefix']
  includeDefaultClassNames?: PaneweaveDomClassOptions['includeDefaultClassNames']
  cornerHandles?: CornerHandlePositionConfig
  cornerHandleIcon?: ReactNode | ((position: CornerHandlePosition) => ReactNode)
  cornerHandleIcons?: CornerHandleIconMap
}

/**
 * Top-level component that renders a recursive split-pane layout.
 *
 * @example
 * ```tsx
 * <PaneweaveLayout store={layoutStore} panelDefinitions={defs} panelContext={ctx} />
 * ```
 */
export function PaneweaveLayout<TPanelId extends string, TContext>({
  store,
  panelDefinitions,
  panelContext,
  className,
  classNamePrefix,
  includeDefaultClassNames,
  cornerHandles = 'top-right',
  cornerHandleIcon,
  cornerHandleIcons,
}: PaneweaveLayoutProps<TPanelId, TContext>) {
  const layout = store((state) => state.layout)
  const panelMap = useMemo(
    () => new Map(panelDefinitions.map((definition) => [definition.id, definition])),
    [panelDefinitions],
  )
  const domClassNames: PaneweaveDomClassNames = useMemo(
    () => createPaneweaveDomClassNames({ classNamePrefix, includeDefaultClassNames }),
    [classNamePrefix, includeDefaultClassNames],
  )
  const rootClassName = className
    ? `${domClassNames.rootClassName} ${className}`
    : domClassNames.rootClassName

  return (
    <div className={rootClassName}>
      <AreaNodeRenderer
        node={layout}
        store={store}
        panelDefinitions={panelDefinitions}
        panelMap={panelMap}
        panelContext={panelContext}
        domClassNames={domClassNames}
        cornerHandles={cornerHandles}
        cornerHandleIcon={cornerHandleIcon}
        cornerHandleIcons={cornerHandleIcons}
      />
    </div>
  )
}
