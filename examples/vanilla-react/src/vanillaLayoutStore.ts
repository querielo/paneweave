import { useSyncExternalStore } from 'react'
import type {
  LayoutLeaf,
  LayoutNode,
  LayoutSplit,
  LayoutStore,
  LayoutStoreState,
  SplitResult,
} from 'paneweave'

export type CreateVanillaLayoutStoreOptions<TPanelId extends string> = {
  initialLayout: LayoutNode<TPanelId>
  persistenceKey?: string
  storage?: Storage
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function getDefaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

function genId(): string {
  return crypto.randomUUID()
}

function updateNode<TPanelId extends string>(
  node: LayoutNode<TPanelId>,
  id: string,
  updater: (n: LayoutNode<TPanelId>) => LayoutNode<TPanelId>,
): LayoutNode<TPanelId> {
  if (node.id === id) return updater(node)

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
  if (root.first.id === targetId || root.second.id === targetId) return root
  return findParent(root.first, targetId) ?? findParent(root.second, targetId)
}

function findLeaf<TPanelId extends string>(
  root: LayoutNode<TPanelId>,
  id: string,
): LayoutLeaf<TPanelId> | null {
  if (root.id === id) return root.type === 'leaf' ? root : null
  if (root.type === 'split') return findLeaf(root.first, id) ?? findLeaf(root.second, id)
  return null
}

function removeNode<TPanelId extends string>(
  root: LayoutNode<TPanelId>,
  targetId: string,
): LayoutNode<TPanelId> {
  if (root.type !== 'split') return root
  if (root.first.id === targetId) return root.second
  if (root.second.id === targetId) return root.first

  return {
    ...root,
    first: removeNode(root.first, targetId),
    second: removeNode(root.second, targetId),
  }
}

function readPersistedLayout<TPanelId extends string>(
  storage: Storage,
  key: string,
): LayoutNode<TPanelId> | null {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as LayoutNode<TPanelId>
  } catch {
    return null
  }
}

export function createVanillaLayoutStore<TPanelId extends string>({
  initialLayout,
  persistenceKey,
  storage,
}: CreateVanillaLayoutStoreOptions<TPanelId>): LayoutStore<TPanelId> {
  const effectiveStorage = storage ?? getDefaultStorage()
  const listeners = new Set<() => void>()
  let layout: LayoutNode<TPanelId> = persistenceKey
    ? (effectiveStorage ? readPersistedLayout<TPanelId>(effectiveStorage, persistenceKey) : null) ??
      initialLayout
    : initialLayout
  let cachedSnapshot: LayoutStoreState<TPanelId> | null = null

  const persist = (): void => {
    if (!persistenceKey || !effectiveStorage) return
    try {
      effectiveStorage.setItem(persistenceKey, JSON.stringify(layout))
    } catch {
      // best effort persistence
    }
  }

  const notify = (): void => {
    listeners.forEach((listener) => listener())
  }

  const setLayout = (next: LayoutNode<TPanelId>): void => {
    layout = next
    cachedSnapshot = null
    persist()
    notify()
  }

  const actions: Omit<LayoutStoreState<TPanelId>, 'layout'> = {
    setAreaPanel(areaId, panelId) {
      setLayout(
        updateNode(layout, areaId, (node) =>
          node.type === 'leaf' ? { ...node, panelId } : node,
        ),
      )
    },

    splitArea(areaId, direction, insertBefore = false, initialRatio = 0.5) {
      let result: SplitResult | null = null

      const next = updateNode(layout, areaId, (node) => {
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
          ratio: clamp01(initialRatio),
          first: insertBefore ? newLeaf : node,
          second: insertBefore ? node : newLeaf,
        }
      })

      setLayout(next)
      return result
    },

    joinArea(keepId) {
      const parent = findParent(layout, keepId)
      if (!parent) return

      const kept = parent.first.id === keepId ? parent.first : parent.second
      setLayout(updateNode(layout, parent.id, () => kept))
    },

    removeArea(targetId) {
      if (layout.type !== 'split') return
      setLayout(removeNode(layout, targetId))
    },

    resizeSplit(splitId, ratio) {
      setLayout(
        updateNode(layout, splitId, (node) =>
          node.type === 'split' ? { ...node, ratio: clamp01(ratio) } : node,
        ),
      )
    },

    resetLayout() {
      setLayout(initialLayout)
    },

    moveArea(sourceId, targetId, direction, insertBefore) {
      if (sourceId === targetId) return
      if (layout.type === 'leaf') return

      const sourceLeaf = findLeaf(layout, sourceId)
      if (!sourceLeaf) return

      let insertedId: string | null = null
      let next = updateNode(layout, targetId, (node) => {
        if (node.type !== 'leaf') return node

        const insertedLeaf: LayoutLeaf<TPanelId> = {
          type: 'leaf',
          id: genId(),
          panelId: sourceLeaf.panelId,
        }
        insertedId = insertedLeaf.id

        return {
          type: 'split',
          id: genId(),
          direction,
          ratio: 0.5,
          first: insertBefore ? insertedLeaf : node,
          second: insertBefore ? node : insertedLeaf,
        }
      })

      if (!insertedId) return
      if (next.type === 'split') next = removeNode(next, sourceId)
      setLayout(next)
    },
  }

  const snapshot = (): LayoutStoreState<TPanelId> => {
    if (!cachedSnapshot) cachedSnapshot = { layout, ...actions }
    return cachedSnapshot
  }

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  const useLayoutStore = (<TSelected,>(
    selector: (state: LayoutStoreState<TPanelId>) => TSelected,
  ): TSelected => {
    const state = useSyncExternalStore(subscribe, snapshot, snapshot)
    return selector(state)
  }) as LayoutStore<TPanelId>

  useLayoutStore.getState = () => snapshot()
  useLayoutStore.setState = (partial, replace = false) => {
    const resolved = typeof partial === 'function' ? partial(snapshot()) : partial
    if (replace) {
      if (resolved.layout) setLayout(resolved.layout)
      return
    }
    if (resolved.layout) setLayout(resolved.layout)
  }

  return useLayoutStore
}
