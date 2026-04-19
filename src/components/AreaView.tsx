import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { getDraggedAreaId, getDropZone, setDraggedAreaId, type DropZone } from '../dragState.js'
import type { PaneweaveDomClassNames } from '../domClassNames.js'
import { MIN_AREA_PX } from '../layoutConstants.js'
import type { LayoutStore } from '../store.js'
import type {
  CornerHandleIconMap,
  CornerHandlePosition,
  CornerHandlePositionConfig,
  LayoutLeaf,
  LayoutNode,
  PanelDefinition,
  SplitDirection,
} from '../types.js'
import { CornerHandle } from './CornerHandle.js'
import { DropOverlay } from './DropOverlay.js'

const ALL_CORNER_POSITIONS: readonly CornerHandlePosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

function normalizeCornerHandlePositions(config: CornerHandlePositionConfig): readonly CornerHandlePosition[] {
  if (config === 'all') {
    return ALL_CORNER_POSITIONS
  }

  if (Array.isArray(config)) {
    const deduped = new Set<CornerHandlePosition>()
    for (const position of config) {
      deduped.add(position)
    }
    return [...deduped]
  }

  return [config as CornerHandlePosition]
}

function resolveCornerHandleIcon(
  position: CornerHandlePosition,
  cornerHandleIcon?: ReactNode | ((position: CornerHandlePosition) => ReactNode),
  cornerHandleIcons?: CornerHandleIconMap,
): ReactNode {
  const mapped = cornerHandleIcons?.[position]
  if (mapped !== undefined) {
    return mapped
  }

  if (typeof cornerHandleIcon === 'function') {
    return cornerHandleIcon(position)
  }

  return cornerHandleIcon ?? null
}

/** Maps visual drop zone to split direction and insertion side. */
function zoneToSplit(zone: DropZone): { direction: SplitDirection; insertBefore: boolean } {
  switch (zone) {
    case 'left':   return { direction: 'vertical',   insertBefore: true }
    case 'right':  return { direction: 'vertical',   insertBefore: false }
    case 'top':    return { direction: 'horizontal', insertBefore: true }
    case 'bottom': return { direction: 'horizontal', insertBefore: false }
  }
}

/** Returns true if an area id exists inside the current layout subtree. */
function containsAreaId<TPanelId extends string>(node: LayoutNode<TPanelId>, areaId: string): boolean {
  if (node.id === areaId) return true
  if (node.type === 'leaf') return false
  return containsAreaId(node.first, areaId) || containsAreaId(node.second, areaId)
}

/**
 * Renders a single leaf panel area with header controls, corner handles, and panel content.
 */
export function AreaView<TPanelId extends string, TContext>({
  area,
  store,
  panelDefinitions,
  panelMap,
  panelContext,
  domClassNames,
  cornerHandles,
  cornerHandleIcon,
  cornerHandleIcons,
}: {
  area: LayoutLeaf<TPanelId>
  store: LayoutStore<TPanelId>
  panelDefinitions: readonly PanelDefinition<TPanelId, TContext>[]
  panelMap: Map<TPanelId, PanelDefinition<TPanelId, TContext>>
  panelContext: TContext
  domClassNames: PaneweaveDomClassNames
  cornerHandles: CornerHandlePositionConfig
  cornerHandleIcon?: ReactNode | ((position: CornerHandlePosition) => ReactNode)
  cornerHandleIcons?: CornerHandleIconMap
}) {
  const setAreaPanel = store((state) => state.setAreaPanel)
  const moveArea = store((state) => state.moveArea)
  const layout = store((state) => state.layout)
  const panelDefinition = panelMap.get(area.panelId)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const [dropZone, setDropZone] = useState<DropZone | null>(null)
  const selectorRef = useRef<HTMLDivElement>(null)
  const areaClassName = panelDefinition?.className
    ? `${domClassNames.areaClassName} ${panelDefinition.className}`
    : domClassNames.areaClassName
  const cornerHandlePositions = normalizeCornerHandlePositions(cornerHandles)

  useEffect(() => {
    if (!selectorOpen) {
      return
    }

    const handler = (event: PointerEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(event.target as Node)) {
        setSelectorOpen(false)
      }
    }

    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  }, [selectorOpen])

  return (
    <section
      data-area-id={area.id}
      data-panel-id={area.panelId}
      className={areaClassName}
      onDragOver={(e) => {
        const dragged = getDraggedAreaId()
        if (!dragged || dragged === area.id) {
          setDropZone(null)
          return
        }
        if (!containsAreaId(layout, dragged)) {
          setDropZone(null)
          return
        }
        e.preventDefault()
        const rect = e.currentTarget.getBoundingClientRect()
        const zone = getDropZone(rect, e.clientX, e.clientY)
        const isHorizontal = zone === 'top' || zone === 'bottom'
        const available = isHorizontal ? rect.height : rect.width
        if (available < MIN_AREA_PX * 2) return
        setDropZone(zone)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDropZone(null)
        }
      }}
      onDrop={(e) => {
        const dragged = getDraggedAreaId()
        if (!dragged || !dropZone) return
        if (!containsAreaId(layout, dragged)) {
          setDropZone(null)
          return
        }
        e.preventDefault()
        const rect = e.currentTarget.getBoundingClientRect()
        const isHorizontal = dropZone === 'top' || dropZone === 'bottom'
        const available = isHorizontal ? rect.height : rect.width
        if (available < MIN_AREA_PX * 2) { setDropZone(null); return }
        const { direction, insertBefore } = zoneToSplit(dropZone)
        moveArea(dragged, area.id, direction, insertBefore)
        setDropZone(null)
      }}
    >
      <div
        className={domClassNames.headerClassName}
        draggable
        onDragStart={(e) => {
          const target = e.target as HTMLElement
          if (target.closest(domClassNames.selectorSelector) || target.closest(domClassNames.cornerHandleSelector)) {
            e.preventDefault()
            setDraggedAreaId(null)
            return
          }
          setDraggedAreaId(area.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => setDraggedAreaId(null)}
      >
        <div className={domClassNames.selectorClassName} ref={selectorRef}>
          <button
            type="button"
            className={domClassNames.selectorTriggerClassName}
            onClick={() => setSelectorOpen((current) => !current)}
          >
            {panelDefinition?.label ?? area.panelId}
            <span className={domClassNames.selectorArrowClassName}>&#x25BE;</span>
          </button>
          {selectorOpen && (
            <div className={domClassNames.selectorMenuClassName}>
              {panelDefinitions.map((definition) => (
                <button
                  key={definition.id}
                  type="button"
                  className={`${domClassNames.selectorOptionClassName}${definition.id === area.panelId ? ' is-active' : ''}`}
                  onClick={() => {
                    setAreaPanel(area.id, definition.id)
                    setSelectorOpen(false)
                  }}
                >
                  {definition.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={domClassNames.headerSpacerClassName} />
      </div>

      <div className={domClassNames.contentClassName}>
        {panelDefinition ? panelDefinition.render({ area, context: panelContext }) : null}
      </div>
      {cornerHandlePositions.map((position) => (
        <CornerHandle
          key={`${area.id}-${position}`}
          areaId={area.id}
          store={store}
          domClassNames={domClassNames}
          position={position}
          icon={resolveCornerHandleIcon(position, cornerHandleIcon, cornerHandleIcons)}
        />
      ))}
      {dropZone && <DropOverlay zone={dropZone} domClassNames={domClassNames} />}
    </section>
  )
}
