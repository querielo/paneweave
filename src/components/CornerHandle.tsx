import { useCallback } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { ReactNode } from 'react'
import type { PaneweaveDomClassNames } from '../domClassNames.js'
import {
  findBottomResizeSplit,
  findLeftResizeSplit,
  findRightResizeSplit,
  findSplitNode,
  findTopResizeSplit,
  type LayoutStore,
} from '../store.js'
import type { CornerHandlePosition } from '../types.js'
import { MIN_CREATED_AREA_PX, MIN_DRAG } from '../layoutConstants.js'

const CORNER_POSITION_CLASS: Record<CornerHandlePosition, string> = {
  'top-left': 'is-top-left',
  'top-right': 'is-top-right',
  'bottom-left': 'is-bottom-left',
  'bottom-right': 'is-bottom-right',
}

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
  position,
  icon,
}: {
  areaId: string
  store: LayoutStore<TPanelId>
  domClassNames: PaneweaveDomClassNames
  position: CornerHandlePosition
  icon?: ReactNode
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
      const horizontalSign = position.endsWith('right') ? -1 : 1
      const verticalSign = position.startsWith('top') ? 1 : -1
      const outwardHorizontalSign = -horizontalSign
      const outwardVerticalSign = -verticalSign
      const resizeHorizontalSplitId =
        outwardHorizontalSign > 0
          ? findRightResizeSplit(layout, areaId)
          : findLeftResizeSplit(layout, areaId)
      const resizeVerticalSplitId =
        outwardVerticalSign > 0
          ? findBottomResizeSplit(layout, areaId)
          : findTopResizeSplit(layout, areaId)
      let preview:
        | {
            splitId: string
            newAreaId: string
            axis: 'horizontal' | 'vertical'
            insertBefore: boolean
          }
        | null = null
      let resizingHorizontal = false
      let resizingVertical = false
      let horizontalResizeRect: DOMRect | null = null
      let verticalResizeRect: DOMRect | null = null

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        document.body.style.cursor = ''
      }

      const onMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX
        const dy = moveEvent.clientY - startY

        if (!preview && !resizingHorizontal && !resizingVertical) {
          const horizontalDominant = Math.abs(dx) >= Math.abs(dy)
          const horizontalInwardIntent = horizontalDominant && dx * horizontalSign > MIN_DRAG
          const verticalInwardIntent = !horizontalDominant && dy * verticalSign > MIN_DRAG
          const horizontalOutwardIntent = horizontalDominant && dx * outwardHorizontalSign > MIN_DRAG
          const verticalOutwardIntent = !horizontalDominant && dy * outwardVerticalSign > MIN_DRAG

          if (!horizontalInwardIntent && !verticalInwardIntent && !horizontalOutwardIntent && !verticalOutwardIntent) {
            return
          }

          if (horizontalOutwardIntent && resizeHorizontalSplitId) {
            const resizeHandle = document.querySelector<HTMLElement>(`[data-split-id="${resizeHorizontalSplitId}"]`)
            const splitContainer = resizeHandle?.closest(domClassNames.splitSelector) as HTMLElement | null
            if (splitContainer) {
              horizontalResizeRect = splitContainer.getBoundingClientRect()
              resizingHorizontal = true
              document.body.style.cursor = 'col-resize'
            }
          }

          if (verticalOutwardIntent && resizeVerticalSplitId) {
            const resizeHandle = document.querySelector<HTMLElement>(`[data-split-id="${resizeVerticalSplitId}"]`)
            const splitContainer = resizeHandle?.closest(domClassNames.splitSelector) as HTMLElement | null
            if (splitContainer) {
              verticalResizeRect = splitContainer.getBoundingClientRect()
              resizingVertical = true
              document.body.style.cursor = 'row-resize'
            }
          }

          if (resizingHorizontal || resizingVertical) {
            return
          }

          if (horizontalInwardIntent) {
            const insertBefore = position.endsWith('left')
            const result = splitArea(areaId, 'vertical', insertBefore, insertBefore ? 0 : 1)
            if (result) {
              preview = {
                ...result,
                axis: 'horizontal',
                insertBefore,
              }
            }
          } else {
            const insertBefore = position.startsWith('top')
            const result = splitArea(areaId, 'horizontal', insertBefore, insertBefore ? 0 : 1)
            if (result) {
              preview = {
                ...result,
                axis: 'vertical',
                insertBefore,
              }
            }
          }

          if (!preview) {
            return
          }
        }

        if (resizingHorizontal && horizontalResizeRect && resizeHorizontalSplitId) {
          horizontalResizeRect =
            (document.querySelector<HTMLElement>(`[data-split-id="${resizeHorizontalSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect() ?? horizontalResizeRect
          const total = Math.max(horizontalResizeRect.width, 1)
          const ratio = (moveEvent.clientX - horizontalResizeRect.left) / total
          store.getState().resizeSplit(resizeHorizontalSplitId, ratio)
          return
        }

        if (resizingVertical && verticalResizeRect && resizeVerticalSplitId) {
          verticalResizeRect =
            (document.querySelector<HTMLElement>(`[data-split-id="${resizeVerticalSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect() ?? verticalResizeRect
          const total = Math.max(verticalResizeRect.height, 1)
          const ratio = (moveEvent.clientY - verticalResizeRect.top) / total
          store.getState().resizeSplit(resizeVerticalSplitId, ratio)
          return
        }

        if (!preview) {
          return
        }

        if (preview.axis === 'horizontal') {
          const signedDx = dx * horizontalSign
          const newAreaWidth = Math.max(0, Math.min(areaRect.width, signedDx))
          const ratio = preview.insertBefore
            ? newAreaWidth / Math.max(areaRect.width, 1)
            : 1 - newAreaWidth / Math.max(areaRect.width, 1)
          store.getState().resizeSplit(preview.splitId, ratio)
          return
        }

        const signedDy = dy * verticalSign
        const newAreaHeight = Math.max(0, Math.min(areaRect.height, signedDy))
        const ratio = preview.insertBefore
          ? newAreaHeight / Math.max(areaRect.height, 1)
          : 1 - newAreaHeight / Math.max(areaRect.height, 1)
        store.getState().resizeSplit(preview.splitId, ratio)
      }

      const onUp = (upEvent: PointerEvent) => {
        cleanup()

        if (resizingHorizontal && resizeHorizontalSplitId) {
          const split = findSplitNode(store.getState().layout, resizeHorizontalSplitId)
          const rect = (document.querySelector<HTMLElement>(`[data-split-id="${resizeHorizontalSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect()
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

        if (resizingVertical && resizeVerticalSplitId) {
          const split = findSplitNode(store.getState().layout, resizeVerticalSplitId)
          const rect = (document.querySelector<HTMLElement>(`[data-split-id="${resizeVerticalSplitId}"]`)?.closest(domClassNames.splitSelector) as HTMLElement | null)?.getBoundingClientRect()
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

        if (preview.axis === 'horizontal') {
          const finalWidth = Math.max(0, Math.min(areaRect.width, (upEvent.clientX - startX) * horizontalSign))
          if (finalWidth < MIN_CREATED_AREA_PX) {
            removeArea(preview.newAreaId)
          }
          return
        }

        const finalHeight = Math.max(0, Math.min(areaRect.height, (upEvent.clientY - startY) * verticalSign))
        if (finalHeight < MIN_CREATED_AREA_PX) {
          removeArea(preview.newAreaId)
        }
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [areaId, domClassNames.splitSelector, layout, position, removeArea, splitArea, store],
  )

  const className = `${domClassNames.cornerHandleClassName} ${CORNER_POSITION_CLASS[position]}`

  return (
    <div className={className} data-corner-position={position} data-has-icon={icon ? 'true' : 'false'} onPointerDown={onPointerDown}>
      {icon}
    </div>
  )
}
