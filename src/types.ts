import type { ReactNode } from 'react'

/** Direction of a split: `'horizontal'` stacks panels top/bottom, `'vertical'` places them left/right. */
export type SplitDirection = 'horizontal' | 'vertical'

/** Supported corner positions for rendering corner-handle controls. */
export type CornerHandlePosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** Config shape for choosing where corner-handle controls render. */
export type CornerHandlePositionConfig = CornerHandlePosition | readonly CornerHandlePosition[] | 'all'

/** Optional icon map for assigning different corner-handle icons per corner. */
export type CornerHandleIconMap = Partial<Record<CornerHandlePosition, ReactNode>>

/** A leaf node in the layout tree — occupies a single panel area. */
export interface LayoutLeaf<TPanelId extends string = string> {
  type: 'leaf'
  id: string
  panelId: TPanelId
}

/** An internal node in the layout tree that splits its space between two children. */
export interface LayoutSplit<TPanelId extends string = string> {
  type: 'split'
  id: string
  direction: SplitDirection
  ratio: number
  first: LayoutNode<TPanelId>
  second: LayoutNode<TPanelId>
}

/** A node in the layout tree — either a leaf panel area or a split container. */
export type LayoutNode<TPanelId extends string = string> = LayoutLeaf<TPanelId> | LayoutSplit<TPanelId>

/** Ids returned after a successful `splitArea` operation. */
export interface SplitResult {
  splitId: string
  newAreaId: string
}

/** Arguments passed to a panel's `render` function. */
export interface PanelRenderArgs<TPanelId extends string, TContext> {
  area: LayoutLeaf<TPanelId>
  context: TContext
}

/** Registry entry that describes a panel type and how to render it. */
export interface PanelDefinition<TPanelId extends string = string, TContext = unknown> {
  id: TPanelId
  label: string
  className?: string
  render: (args: PanelRenderArgs<TPanelId, TContext>) => ReactNode
}

/** Options for persisting the layout tree to a `Storage` implementation. */
export interface LayoutPersistenceOptions {
  storageKey: string
  storage?: Storage
}
