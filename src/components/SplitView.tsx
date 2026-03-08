import type { ReactNode } from 'react'
import type { PaneweaveDomClassNames } from '../domClassNames.js'
import type { LayoutStore } from '../store.js'
import type { LayoutNode, LayoutSplit } from '../types.js'

export function SplitView<TPanelId extends string>({
  split,
  renderNode,
  domClassNames,
}: {
  split: LayoutSplit<TPanelId>
  store: LayoutStore<TPanelId>
  renderNode: (node: LayoutNode<TPanelId>) => ReactNode
  domClassNames: PaneweaveDomClassNames
}) {
  const isVertical = split.direction === 'vertical'
  const style = isVertical
    ? { gridTemplateColumns: `${split.ratio * 100}% 5px ${(1 - split.ratio) * 100}%` }
    : { gridTemplateRows: `${split.ratio * 100}% 5px ${(1 - split.ratio) * 100}%` }

  return (
    <div className={`${domClassNames.splitClassName} ${isVertical ? domClassNames.splitVerticalClassName : domClassNames.splitHorizontalClassName}`} style={style}>
      {renderNode(split.first)}
      <div className={domClassNames.resizeHandleClassName} data-split-id={split.id} data-split-dir={isVertical ? 'v' : 'h'} />
      {renderNode(split.second)}
    </div>
  )
}
