import { useSyncExternalStore } from 'react'
import { createStore, type Store } from 'redux'
import type {
  LayoutLeaf,
  LayoutNode,
  LayoutSplit,
  LayoutStore,
  LayoutStoreState,
  SplitResult,
} from 'paneweave'

type ReduxLayoutState<TPanelId extends string> = {
  layout: LayoutNode<TPanelId>
}

type ReduxLayoutAction<TPanelId extends string> = {
  type: 'layout/set'
  layout: LayoutNode<TPanelId>
}

export type CreateReduxLayoutStoreOptions<TPanelId extends string> = {
  initialLayout: LayoutNode<TPanelId>
  persistenceKey?: string
  storage?: Storage
}

function genId(): string {
  return crypto.randomUUID()
}

function updateNode<TPanelId extends string>(
  node: LayoutNode<TPanelId>,
  id: string,
  updater: (n: LayoutNode<TPanelId>) => LayoutNode<TPanelId>,
): LayoutNode<TPanelId> {
  if (node.id === id) {
    return updater(node)
  }

  if (node.type === 'split') {
    return {
      ...node,
      first: updateNode(node.first, id, updater),
      second: updateNode(node.second, id, updater),
    }
  }

  return node
}

function findParent<TPanelId extends string>(
  root: LayoutNode<TPanelId>,
  targetId: string,
): LayoutSplit<TPanelId> | null {
  if (root.type !== 'split') return null

  if (root.first.id === targetId || root.second.id === targetId) {
    return root
  }

  return findParent(root.first, targetId) ?? findParent(root.second, targetId)
}

function findLeaf<TPanelId extends string>(
  root: LayoutNode<TPanelId>,
  id: string,
): LayoutLeaf<TPanelId> | null {
  if (root.id === id) {
    return root.type === 'leaf' ? root : null
  }

  if (root.type === 'split') {
    return findLeaf(root.first, id) ?? findLeaf(root.second, id)
  }

  return null
}

function removeNode<TPanelId extends string>(
  root: LayoutNode<TPanelId>,
  targetId: string,
): LayoutNode<TPanelId> {
  if (root.type !== 'split') {
    return root
  }

  if (root.first.id === targetId) {
    return root.second
  }

  if (root.second.id === targetId) {
    return root.first
  }

  return {
    ...root,
    first: removeNode(root.first, targetId),
    second: removeNode(root.second, targetId),
  }
}

function createReducer<TPanelId extends string>(initialState: ReduxLayoutState<TPanelId>) {
  return (
    state: ReduxLayoutState<TPanelId> = initialState,
    action: ReduxLayoutAction<TPanelId>,
  ): ReduxLayoutState<TPanelId> => {
    switch (action.type) {
      case 'layout/set':
        return { layout: action.layout }
      default:
        return state
    }
  }
}

function readPersistedLayout<TPanelId extends string>(
  storage: Storage,
  persistenceKey: string,
): LayoutNode<TPanelId> | null {
  try {
    const raw = storage.getItem(persistenceKey)
    if (!raw) return null
    return JSON.parse(raw) as LayoutNode<TPanelId>
  } catch {
    return null
  }
}

export function createReduxLayoutStore<TPanelId extends string>({
  initialLayout,
  persistenceKey,
  storage = globalThis.localStorage,
}: CreateReduxLayoutStoreOptions<TPanelId>): {
  reduxStore: Store<ReduxLayoutState<TPanelId>, ReduxLayoutAction<TPanelId>>
  layoutStore: LayoutStore<TPanelId>
} {
  const persisted = persistenceKey
    ? readPersistedLayout<TPanelId>(storage, persistenceKey)
    : null

  const startingState: ReduxLayoutState<TPanelId> = {
    layout: persisted ?? initialLayout,
  }

  const reduxStore = createStore(createReducer<TPanelId>(startingState), startingState)

  if (persistenceKey) {
    reduxStore.subscribe(() => {
      try {
        storage.setItem(persistenceKey, JSON.stringify(reduxStore.getState().layout))
      } catch {
        // Best effort persistence; ignore storage failures.
      }
    })
  }

  const dispatchLayout = (layout: LayoutNode<TPanelId>): void => {
    reduxStore.dispatch({ type: 'layout/set', layout })
  }

  const actions: Omit<LayoutStoreState<TPanelId>, 'layout'> = {
    setAreaPanel(areaId, panelId) {
      const next = updateNode(reduxStore.getState().layout, areaId, (node) =>
        node.type === 'leaf' ? { ...node, panelId } : node,
      )
      dispatchLayout(next)
    },

    splitArea(areaId, direction, insertBefore = false, initialRatio = 0.5) {
      let result: SplitResult | null = null

      const next = updateNode(reduxStore.getState().layout, areaId, (node) => {
        if (node.type !== 'leaf') return node

        const newAreaId = genId()
        const splitId = genId()
        const newLeaf: LayoutLeaf<TPanelId> = {
          type: 'leaf',
          id: newAreaId,
          panelId: node.panelId,
        }

        result = { splitId, newAreaId }

        return {
          type: 'split',
          id: splitId,
          direction,
          ratio: Math.max(0, Math.min(1, initialRatio)),
          first: insertBefore ? newLeaf : node,
          second: insertBefore ? node : newLeaf,
        }
      })

      dispatchLayout(next)
      return result
    },

    joinArea(keepId) {
      const parent = findParent(reduxStore.getState().layout, keepId)
      if (!parent) return

      const kept = parent.first.id === keepId ? parent.first : parent.second
      const next = updateNode(reduxStore.getState().layout, parent.id, () => kept)
      dispatchLayout(next)
    },

    removeArea(targetId) {
      const root = reduxStore.getState().layout
      if (root.type !== 'split') return
      dispatchLayout(removeNode(root, targetId))
    },

    resizeSplit(splitId, ratio) {
      const next = updateNode(reduxStore.getState().layout, splitId, (node) =>
        node.type === 'split'
          ? { ...node, ratio: Math.max(0, Math.min(1, ratio)) }
          : node,
      )
      dispatchLayout(next)
    },

    resetLayout() {
      dispatchLayout(initialLayout)
    },

    moveArea(sourceId, targetId, direction, insertBefore) {
      if (sourceId === targetId) return

      const root = reduxStore.getState().layout
      if (root.type === 'leaf') return

      const sourceLeaf = findLeaf(root, sourceId)
      if (!sourceLeaf) return

      let newAreaId: string | null = null
      let next = updateNode(root, targetId, (node) => {
        if (node.type !== 'leaf') return node

        const insertedLeaf: LayoutLeaf<TPanelId> = {
          type: 'leaf',
          id: genId(),
          panelId: sourceLeaf.panelId,
        }
        newAreaId = insertedLeaf.id

        return {
          type: 'split',
          id: genId(),
          direction,
          ratio: 0.5,
          first: insertBefore ? insertedLeaf : node,
          second: insertBefore ? node : insertedLeaf,
        }
      })

      if (!newAreaId) return

      if (next.type === 'split') {
        next = removeNode(next, sourceId)
      }

      dispatchLayout(next)
    },
  }

  const toLayoutStoreState = (): LayoutStoreState<TPanelId> => ({
    layout: reduxStore.getState().layout,
    ...actions,
  })

  const useLayoutStore = (<TSelected,>(
    selector: (state: LayoutStoreState<TPanelId>) => TSelected,
  ): TSelected => {
    useSyncExternalStore(reduxStore.subscribe, reduxStore.getState, reduxStore.getState)
    return selector(toLayoutStoreState())
  }) as LayoutStore<TPanelId>

  useLayoutStore.getState = () => toLayoutStoreState()
  useLayoutStore.setState = (partial, replace = false) => {
    const resolved = typeof partial === 'function'
      ? partial(toLayoutStoreState())
      : partial

    if (replace) {
      if (resolved.layout) {
        dispatchLayout(resolved.layout)
      }
      return
    }

    if (resolved.layout) {
      dispatchLayout(resolved.layout)
    }
  }

  return {
    reduxStore,
    layoutStore: useLayoutStore,
  }
}
