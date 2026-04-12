import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { LayoutNode, LayoutPersistenceOptions } from './types.js'
import {
  createStateCreator,
  findFirstLeafByPanelId,
  findRightResizeSplit,
  findSiblingId,
  findSplitNode,
  findTopResizeSplit,
  type LayoutStore,
  type LayoutStoreState,
} from './store.js'

export {
  findFirstLeafByPanelId,
  findRightResizeSplit,
  findSiblingId,
  findSplitNode,
  findTopResizeSplit,
}
export type { LayoutStore, LayoutStoreState }

/** Options accepted by `createLayoutStore`. */
export interface CreateLayoutStoreOptions<TPanelId extends string = string> {
  initialLayout: LayoutNode<TPanelId>
  persistence?: LayoutPersistenceOptions
}

/**
 * Creates a Zustand store that manages the layout tree.
 *
 * @param options.initialLayout - The default layout tree used on first render and after `resetLayout`.
 * @param options.persistence - Optional storage key and `Storage` implementation for persisting the layout.
 * @returns A bound Zustand store to pass to `<PaneweaveLayout>`.
 */
export function createLayoutStore<TPanelId extends string>({
  initialLayout,
  persistence,
}: CreateLayoutStoreOptions<TPanelId>): LayoutStore<TPanelId> {
  const stateCreator = createStateCreator(initialLayout)

  if (!persistence) {
    return create<LayoutStoreState<TPanelId>>()((set) => stateCreator(set)) as unknown as LayoutStore<TPanelId>
  }

  return create<LayoutStoreState<TPanelId>>()(
    persist(
      (set) => stateCreator(set),
      {
        name: persistence.storageKey,
        storage: createJSONStorage(() => persistence.storage ?? globalThis.localStorage),
        partialize: (state) => ({ layout: state.layout }),
      },
    ),
  ) as unknown as LayoutStore<TPanelId>
}
