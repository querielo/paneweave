import { useCallback } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { PaneweaveDomClassNames } from '../domClassNames.js'
import { findRightResizeSplit, findSplitNode, findTopResizeSplit, type LayoutStore } from '../store.js'
import type { SplitDirection } from '../types.js'
import { MIN_CREATED_AREA_PX, MIN_DRAG } from '../layoutConstants.js'

/**
 * A small drag handle in the header of each panel area.
 *
 * Dragging it creates a new split, or resizes an adjacent split when dragged
 * toward an existing handle boundary.
 */
export function CornerHandle<TPanelId extends string>({
  areaId,
  store,
  domClassNames,
}: {
  areaId: string
  store: LayoutStore<TPanelId>
  domClassNames: PaneweaveDomClassNames
}) {
  const splitArea = store((state) => state.splitArea)
  const removeArea = store((state) => state.removeArea)
  const layout = store((state) => state.layout)

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault()
      event.stopPropagation()

      const areaElement = (event.currentTarget as HTMLElement).closest('[data-area-id]') as HTMLElement | null
      if (!areaElement) {
        return
      }

      const areaRect = areaElement.getBoundingClientRect()
      const startX = event.clientX
      const startY = event.clientY
      const resizeSplitId = findRightResizeSplit(layout, areaId)
      const topResizeSplitId = findTopResizeSplit(layout, areaId)
      let preview:
        | {
            splitId: string
            newAreaId: string
            direction: SplitDirection
          }
        | null = null
      let resizingRight = false
      let resizingTop = false
      let rightResizeRect: DOMRect | null = null
      let topResizeRect: DOMRect | null = null

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        document.body.style.cursor = ''
      }

      const onMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX
        const dy = moveEvent.clientY - startY

        if (!preview && !resizingRight && !resizingTop) {
          const resizeIntent = dx > MIN_DRAG && Math.abs(dx) >= Math.abs(dy)
          const topResizeIntent = dy < -MIN_DRAG && Math.abs(dy) > Math.abs(dx)
          const horizontalIntent = dx < -MIN_DRAG && Math.abs(dx) >= Math.abs(dy)
          const verticalIntent = dy > MIN_DRAG && Math.abs(dy) > Math.abs(dx)

          if (!resizeIntent && !topResizeIntent && !horizontalIntent && !verticalIntent) {
            return
          }

          if (resizeIntent && resizeSplitId) {
            const resizeHandle = document.querySelector<HTMLElement>(`[data-split-id="${resizeSplitId}"]`)
            const splitContainer = resizeHandle?.closest(domClassNames.splitSelector) as HTMLElement | null
            if (splitContainer) {
              rightResizeRect = splitContainer.getBoundingClientRect()
              resizingRight = true
              document.body.style.cursor = 'col-resize'
            }
          }

          if (topResizeIntent && topResizeSplitId) {
            const resizeHandle = document.querySelector<HTMLElement>(`[data-split-id="${topResizeSplitId}"]`)
            const splitContainer = resizeHandle?.closest(domClassNames.splitSelector) as HTMLElement | null
            if (splitContainer) {
              topResizeRect = splitContainer.getBoundingClientRect()
              resizingTop = true
              document.body.style.cursor = 'row-resize'
            }
          }

          if (resizingRight || resizingTop) {
            return
          }

          if (horizontalIntent) {
            const result = splitArea(areaId, 'vertical', false, 1)
            if (result) {
              preview = { ...result, direction: 'vertical' }
            }
          } else {
            const result = splitArea(areaId, 'horizontal', true, 0)
            if (result) {
              preview = { ...result, direction: 'horizontal' }
            }
          }

          if (!preview) {
            return
          }
        }

        if (resizingRight && rightResizeRect && resizeSplitId) {
          rightResizeRect =
            (document.querySelector<HTMLElement>(`[data-split-id="${resizeSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect() ?? rightResizeRect
          const total = Math.max(rightResizeRect.width, 1)
          const ratio = (moveEvent.clientX - rightResizeRect.left) / total
          store.getState().resizeSplit(resizeSplitId, ratio)
          return
        }

        if (resizingTop && topResizeRect && topResizeSplitId) {
          topResizeRect =
            (document.querySelector<HTMLElement>(`[data-split-id="${topResizeSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect() ?? topResizeRect
          const total = Math.max(topResizeRect.height, 1)
          const ratio = (moveEvent.clientY - topResizeRect.top) / total
          store.getState().resizeSplit(topResizeSplitId, ratio)
          return
        }

        if (!preview) {
          return
        }

        if (preview.direction === 'vertical') {
          const newAreaWidth = Math.max(0, Math.min(areaRect.width, -dx))
          const ratio = 1 - newAreaWidth / Math.max(areaRect.width, 1)
          store.getState().resizeSplit(preview.splitId, ratio)
          return
        }

        const newAreaHeight = Math.max(0, Math.min(areaRect.height, dy))
        const ratio = newAreaHeight / Math.max(areaRect.height, 1)
        store.getState().resizeSplit(preview.splitId, ratio)
      }

      const onUp = (upEvent: PointerEvent) => {
        cleanup()

        if (resizingRight && resizeSplitId) {
          const split = findSplitNode(store.getState().layout, resizeSplitId)
          const rect = (document.querySelector<HTMLElement>(`[data-split-id="${resizeSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect()
          if (split && rect) {
            const ratio = split.ratio
            const firstPixels = ratio * rect.width
            const secondPixels = (1 - ratio) * rect.width
            if (firstPixels < MIN_CREATED_AREA_PX) {
              removeArea(split.first.id)
            } else if (secondPixels < MIN_CREATED_AREA_PX) {
              removeArea(split.second.id)
            }
          }
          return
        }

        if (resizingTop && topResizeSplitId) {
          const split = findSplitNode(store.getState().layout, topResizeSplitId)
          const rect = (document.querySelector<HTMLElement>(`[data-split-id="${topResizeSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect()
          if (split && rect) {
            const ratio = split.ratio
            const firstPixels = ratio * rect.height
            const secondPixels = (1 - ratio) * rect.height
            if (firstPixels < MIN_CREATED_AREA_PX) {
              removeArea(split.first.id)
            } else if (secondPixels < MIN_CREATED_AREA_PX) {
              removeArea(split.second.id)
            }
          }
          return
        }

        if (!preview) {
          return
        }

        if (preview.direction === 'vertical') {
          const finalWidth = Math.max(0, Math.min(areaRect.width, -(upEvent.clientX - startX)))
          if (finalWidth < MIN_CREATED_AREA_PX) {
            removeArea(preview.newAreaId)
          }
          return
        }

        const finalHeight = Math.max(0, Math.min(areaRect.height, upEvent.clientY - startY))
        if (finalHeight < MIN_CREATED_AREA_PX) {
          removeArea(preview.newAreaId)
        }
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [areaId, domClassNames.splitSelector, layout, removeArea, splitArea, store],
  )

  return <div className={domClassNames.cornerHandleClassName} onPointerDown={onPointerDown} />
}
