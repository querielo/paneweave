import type { DropZone } from '../dragState.js'
import type { PaneweaveDomClassNames } from '../domClassNames.js'

/**
 * Absolute-positioned overlay rendered inside a panel area during a drag-over.
 * Highlights the half of the area where the panel will be dropped.
 */
export function DropOverlay({
  zone,
  domClassNames,
}: {
  zone: DropZone
  domClassNames: PaneweaveDomClassNames
}) {
  return <div className={domClassNames.dropOverlayClassName} data-zone={zone} />
}
