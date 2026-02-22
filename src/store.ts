import type { LayoutNode, SplitDirection, SplitResult } from './types.js'

export interface LayoutStoreState<TPanelId extends string = string> {
  layout: LayoutNode<TPanelId>
  setAreaPanel: (areaId: string, panelId: TPanelId) => void
  splitArea: (areaId: string, direction: SplitDirection, insertBefore?: boolean, initialRatio?: number) => SplitResult | null
  joinArea: (keepId: string) => void
  removeArea: (targetId: string) => void
  resizeSplit: (splitId: string, ratio: number) => void
  resetLayout: () => void
  moveArea: (sourceId: string, targetId: string, direction: SplitDirection, insertBefore: boolean) => void
}

export interface LayoutStore<TPanelId extends string = string> {
  <TSelected>(selector: (state: LayoutStoreState<TPanelId>) => TSelected): TSelected
  getState: () => LayoutStoreState<TPanelId>
  setState: (partial: Partial<LayoutStoreState<TPanelId>>, replace?: boolean) => void
}

export interface CreateLayoutStoreOptions<TPanelId extends string = string> {
  initialLayout: LayoutNode<TPanelId>
}

export function createLayoutStore<TPanelId extends string>(_options: CreateLayoutStoreOptions<TPanelId>): LayoutStore<TPanelId> {
  throw new Error('Not implemented yet')
}
