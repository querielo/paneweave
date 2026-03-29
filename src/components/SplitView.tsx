import { useCallback, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import type { PaneweaveDomClassNames } from '../domClassNames.js'
import type { LayoutStore } from '../store.js'
import type { LayoutNode, LayoutSplit } from '../types.js'
import { findPerpendicularHandle } from '../findPerpendicularHandle.js'
import { MIN_AREA_PX } from '../layoutConstants.js'

/**
 * Renders a split container with a draggable resize handle between two child nodes.
 *
 * Child nodes are rendered via the `renderNode` callback to avoid circular imports.
 */
export function SplitView<TPanelId extends string>({
  split,
  store,
  renderNode,
  domClassNames,
}: {
  split: LayoutSplit<TPanelId>
  store: LayoutStore<TPanelId>
  renderNode: (node: LayoutNode<TPanelId>) => ReactNode
  domClassNames: PaneweaveDomClassNames
}) {
  const resizeSplit = store((state) => state.resizeSplit)
  const removeArea = store((state) => state.removeArea)
  const containerRef = useRef<HTMLDivElement>(null)
  const isVertical = split.direction === 'vertical'
  const hoveredPerpendicularRef = useRef<HTMLElement | null>(null)

  const clearPerpendicularHover = useCallback(() => {
    hoveredPerpendicularRef.current?.classList.remove('is-hovered')
    hoveredPerpendicularRef.current = null
  }, [])

  /** Returns true if handle's split container has enough space for both panes at min size. */
  const canDragHandle = useCallback((handle: HTMLElement): boolean => {
    const splitContainer = handle.closest(domClassNames.splitSelector) as HTMLElement | null
    if (!splitContainer) {
      return false
    }

    const rect = splitContainer.getBoundingClientRect()
    const isV = handle.dataset.splitDir === 'v'
    const total = isV ? rect.width : rect.height
    return total >= MIN_AREA_PX * 2
  }, [])

  /** Syncs css class used to gate visual hover state for non-draggable handles. */
  const syncHandleDragClass = useCallback((handle: HTMLElement): boolean => {
    const canDrag = canDragHandle(handle)
    handle.classList.toggle('can-drag', canDrag)
    return canDrag
  }, [canDragHandle])

  const onHandlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const target = event.currentTarget as HTMLElement
      const paneweaveRoot = target.closest(domClassNames.rootSelector)
      if (!paneweaveRoot) {
        return
      }

      const canDragCurrent = syncHandleDragClass(target)
      if (!canDragCurrent) {
        target.style.cursor = ''
        clearPerpendicularHover()
        return
      }

      const currentContainer = target.closest(domClassNames.splitSelector) as HTMLElement | null
      const hit = findPerpendicularHandle(
        paneweaveRoot,
        isVertical,
        event.clientX,
        event.clientY,
        currentContainer,
        domClassNames.splitSelector,
      )
      const hitEl = hit
        ? paneweaveRoot.querySelector<HTMLElement>(`[data-split-id="${hit.splitId}"]`)
        : null
      const canDragPerpendicular = hitEl ? syncHandleDragClass(hitEl) : false
      target.style.cursor = canDragPerpendicular ? 'move' : ''

      const nextHovered = canDragPerpendicular ? hitEl : null

      if (hoveredPerpendicularRef.current !== nextHovered) {
        clearPerpendicularHover()
        if (nextHovered) {
          nextHovered.classList.add('is-hovered')
          hoveredPerpendicularRef.current = nextHovered
        }
      }
    },
    [domClassNames.rootSelector, domClassNames.splitSelector, isVertical, clearPerpendicularHover, syncHandleDragClass],
  )

  const onHandlePointerEnter = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    syncHandleDragClass(event.currentTarget as HTMLElement)
  }, [syncHandleDragClass])

  const onHandlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault()

      const container = containerRef.current
      if (!container) {
        return
      }

      const rect = container.getBoundingClientRect()
      const target = event.currentTarget as HTMLElement
      if (!syncHandleDragClass(target)) {
        return
      }
      target.setPointerCapture(event.pointerId)

      const paneweaveRoot = container.closest(domClassNames.rootSelector)
      const currentContainer = target.closest(domClassNames.splitSelector) as HTMLElement | null
      const rawPerpendicularHandle = paneweaveRoot
        ? findPerpendicularHandle(
          paneweaveRoot,
          isVertical,
          event.clientX,
          event.clientY,
          currentContainer,
          domClassNames.splitSelector,
        )
        : null
      const rawPerpendicularEl = rawPerpendicularHandle
        ? paneweaveRoot?.querySelector<HTMLElement>(`[data-split-id="${rawPerpendicularHandle.splitId}"]`) ?? null
        : null
      const perpendicularHandle = rawPerpendicularHandle && rawPerpendicularEl && syncHandleDragClass(rawPerpendicularEl)
        ? rawPerpendicularHandle
        : null

      if (perpendicularHandle) {
        document.body.style.cursor = 'move'
      }

      const onMove = (moveEvent: PointerEvent) => {
        const total = isVertical ? rect.width : rect.height
        const position = isVertical ? moveEvent.clientX - rect.left : moveEvent.clientY - rect.top
        const ratio = position / total
        const firstPixels = ratio * total
        const secondPixels = (1 - ratio) * total

        if (firstPixels < MIN_AREA_PX) {
          removeArea(split.first.id)
          target.releasePointerCapture(event.pointerId)
          target.removeEventListener('pointermove', onMove)
          target.removeEventListener('pointerup', onUp)
          document.body.style.cursor = ''
          return
        }

        if (secondPixels < MIN_AREA_PX) {
          removeArea(split.second.id)
          target.releasePointerCapture(event.pointerId)
          target.removeEventListener('pointermove', onMove)
          target.removeEventListener('pointerup', onUp)
          document.body.style.cursor = ''
          return
        }

        resizeSplit(split.id, ratio)

        if (perpendicularHandle && perpendicularHandle.container.isConnected) {
          const perpendicularRect = perpendicularHandle.container.getBoundingClientRect()
          const perpendicularTotal = isVertical ? perpendicularRect.height : perpendicularRect.width
          if (perpendicularTotal > 0) {
            const perpendicularPosition = isVertical
              ? moveEvent.clientY - perpendicularRect.top
              : moveEvent.clientX - perpendicularRect.left
            const clamped = Math.max(
              MIN_AREA_PX / perpendicularTotal,
              Math.min(1 - MIN_AREA_PX / perpendicularTotal, perpendicularPosition / perpendicularTotal),
            )
            resizeSplit(perpendicularHandle.splitId, clamped)
          }
        }
      }

      const onUp = () => {
        target.releasePointerCapture(event.pointerId)
        target.removeEventListener('pointermove', onMove)
        target.removeEventListener('pointerup', onUp)
        document.body.style.cursor = ''
      }

      target.addEventListener('pointermove', onMove)
      target.addEventListener('pointerup', onUp)
    },
    [
      domClassNames.rootSelector,
      domClassNames.splitSelector,
      isVertical,
      removeArea,
      resizeSplit,
      split.first.id,
      split.id,
      split.second.id,
      syncHandleDragClass,
    ],
  )

  return (
    <div
      ref={containerRef}
      className={`${domClassNames.splitClassName} ${isVertical ? domClassNames.splitVerticalClassName : domClassNames.splitHorizontalClassName}`}
      style={
        isVertical
          ? { gridTemplateColumns: `minmax(0,${split.ratio}fr) 6px minmax(0,${1 - split.ratio}fr)` }
          : { gridTemplateRows: `minmax(0,${split.ratio}fr) 6px minmax(0,${1 - split.ratio}fr)` }
      }
    >
      {renderNode(split.first)}
      <div
        className={`${domClassNames.resizeHandleClassName} ${isVertical ? domClassNames.resizeHandleVerticalClassName : domClassNames.resizeHandleHorizontalClassName}`}
        data-split-id={split.id}
        data-split-dir={isVertical ? 'v' : 'h'}
        onPointerDown={onHandlePointerDown}
        onPointerEnter={onHandlePointerEnter}
        onPointerMove={onHandlePointerMove}
        onPointerLeave={(event) => {
          ;(event.currentTarget as HTMLElement).style.cursor = ''
          clearPerpendicularHover()
        }}
      />
      {renderNode(split.second)}
    </div>
  )
}
