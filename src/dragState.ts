/** Direction quadrant where a dragged panel is hovering over a target. */
export type DropZone = 'left' | 'right' | 'top' | 'bottom'

/** Ephemeral drag state — only one active panel drag at a time. */
let draggedAreaId: string | null = null

/** Set which area is currently being dragged. Pass `null` on drag end. */
export function setDraggedAreaId(id: string | null): void {
  draggedAreaId = id
}

/** Get id of area currently being dragged, or `null` if none. */
export function getDraggedAreaId(): string | null {
  return draggedAreaId
}

/**
 * Determine drop zone quadrant based on pointer position within a rect.
 * Divides the rect into 4 triangles from the center point.
 */
export function getDropZone(rect: DOMRect, clientX: number, clientY: number): DropZone {
  const nx = (clientX - rect.left) / rect.width   // 0..1
  const ny = (clientY - rect.top) / rect.height   // 0..1
  const distH = Math.abs(nx - 0.5)
  const distV = Math.abs(ny - 0.5)
  if (distH >= distV) {
    return nx < 0.5 ? 'left' : 'right'
  }
  return ny < 0.5 ? 'top' : 'bottom'
}
