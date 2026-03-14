import { INTERSECTION_SNAP } from './layoutConstants.js'

/**
 * Finds the closest perpendicular resize handle to the current pointer position.
 *
 * Used when dragging a resize handle to simultaneously resize an intersecting split.
 *
 * @param paneweaveRoot - The root layout element to search within.
 * @param isVertical - Whether the dragged handle is vertical (col-resize).
 * @param clientX - Pointer X coordinate.
 * @param clientY - Pointer Y coordinate.
 * @param originContainer - Split container of the active dragged handle.
 * @returns The nearest perpendicular handle's split id and container element, or null.
 */
export function findPerpendicularHandle(
  paneweaveRoot: Element,
  isVertical: boolean,
  clientX: number,
  clientY: number,
  originContainer?: HTMLElement | null,
  splitSelector = '.paneweave-layout-split',
): { splitId: string; container: HTMLElement } | null {
  const perpendicularSelector = isVertical ? '[data-split-dir="h"]' : '[data-split-dir="v"]'
  const perpendicularHandles = paneweaveRoot.querySelectorAll<HTMLElement>(perpendicularSelector)
  let best: { splitId: string; container: HTMLElement; distance: number } | null = null
  let bestAncestor: { splitId: string; container: HTMLElement; distance: number } | null = null

  for (const handle of perpendicularHandles) {
    const rect = handle.getBoundingClientRect()
    const inRange = isVertical
      ? clientY >= rect.top - INTERSECTION_SNAP && clientY <= rect.bottom + INTERSECTION_SNAP
      : clientX >= rect.left - INTERSECTION_SNAP && clientX <= rect.right + INTERSECTION_SNAP

    if (!inRange) {
      continue
    }

    const distance = isVertical
      ? Math.abs(clientY - (rect.top + rect.bottom) / 2)
      : Math.abs(clientX - (rect.left + rect.right) / 2)

    if (!best || distance < best.distance) {
      const container = handle.closest(splitSelector) as HTMLElement | null
      const splitId = handle.dataset.splitId
      if (container && splitId) {
        best = { splitId, container, distance }
        if (originContainer && container !== originContainer && container.contains(originContainer)) {
          if (!bestAncestor || distance < bestAncestor.distance) {
            bestAncestor = { splitId, container, distance }
          }
        }
      }
    }
  }

  return bestAncestor ?? best
}
