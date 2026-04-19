import { useSyncExternalStore } from 'react'
import type { LayoutLeaf, LayoutNode, LayoutPersistenceOptions, LayoutSplit, SplitDirection, SplitResult } from './types.js'

/** Full Zustand state shape for a layout store instance. */
export interface LayoutStoreState<TPanelId extends string = string> {
  /** Current layout tree root. */
  layout: LayoutNode<TPanelId>
  /** Replaces a leaf panel type by area id. */
  setAreaPanel: (areaId: string, panelId: TPanelId) => void
  /** Splits a target leaf and returns ids for created nodes. */
  splitArea: (
    areaId: string,
    direction: SplitDirection,
    insertBefore?: boolean,
    initialRatio?: number,
  ) => SplitResult | null
  /** Removes an area's sibling and keeps this area in place. */
  joinArea: (keepId: string) => void
  /** Removes an area and collapses its parent split. */
  removeArea: (targetId: string) => void
  /** Updates split ratio, clamped to the [0,1] range. */
  resizeSplit: (splitId: string, ratio: number) => void
  /** Restores `layout` to the initial tree. */
  resetLayout: () => void
  /**
   * Moves a panel area next to another area by splitting the target.
   * The source area is removed after the split. No-op if source equals target
   * or source is the only remaining leaf.
   */
  moveArea: (sourceId: string, targetId: string, direction: SplitDirection, insertBefore: boolean) => void
}

/**
 * Generic store contract consumed by layout components.
 *
 * Compatible with Zustand-style hook stores, but does not require Zustand
 * types in consumers that only import the root package API.
 */
export interface LayoutStore<TPanelId extends string = string> {
  <TSelected>(selector: (state: LayoutStoreState<TPanelId>) => TSelected): TSelected
  getState: () => LayoutStoreState<TPanelId>
  setState: (
    partial:
      | Partial<LayoutStoreState<TPanelId>>
      | ((state: LayoutStoreState<TPanelId>) => Partial<LayoutStoreState<TPanelId>> | LayoutStoreState<TPanelId>),
    replace?: boolean,
  ) => void
}

/** Generates unique ids for split and leaf nodes. */
function genId(): string {
  return crypto.randomUUID()
}

/**
 * Recursively finds `id` and applies an immutable node update.
 *
 * @param node - Current node in traversal.
 * @param id - Node id to update.
 * @param updater - Mapping function for the matched node.
 */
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

/** Finds the immediate split parent of a node id. */
function findParent<TPanelId extends string>(root: LayoutNode<TPanelId>, targetId: string): LayoutSplit<TPanelId> | null {
  if (root.type !== 'split') {
    return null
  }

  if (root.first.id === targetId || root.second.id === targetId) {
    return root
  }

  return findParent(root.first, targetId) ?? findParent(root.second, targetId)
}

/** Returns true when the tree contains `targetId`. */
function containsArea<TPanelId extends string>(node: LayoutNode<TPanelId>, targetId: string): boolean {
  if (node.id === targetId) {
    return true
  }

  if (node.type !== 'split') {
    return false
  }

  return containsArea(node.first, targetId) || containsArea(node.second, targetId)
}

/** Returns the left-most leaf id in traversal order for a subtree. */
function firstLeafId<TPanelId extends string>(node: LayoutNode<TPanelId>): string {
  if (node.type === 'leaf') {
    return node.id
  }

  return firstLeafId(node.first)
}

/** Finds a leaf node by id, or null when id points to a split/missing node. */
function findLeaf<TPanelId extends string>(root: LayoutNode<TPanelId>, id: string): LayoutLeaf<TPanelId> | null {
  if (root.id === id) {
    return root.type === 'leaf' ? root : null
  }
  if (root.type === 'split') {
    return findLeaf(root.first, id) ?? findLeaf(root.second, id)
  }
  return null
}

/** Removes a node id and collapses its parent split to the sibling branch. */
function removeNode<TPanelId extends string>(root: LayoutNode<TPanelId>, targetId: string): LayoutNode<TPanelId> {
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

/**
 * Creates the Zustand state creator with all layout operations.
 *
 * @param initialLayout - Baseline layout used for initialization and reset.
 */
export function createStateCreator<TPanelId extends string>(initialLayout: LayoutNode<TPanelId>) {
  return (set: (partial: Partial<LayoutStoreState<TPanelId>> | ((state: LayoutStoreState<TPanelId>) => Partial<LayoutStoreState<TPanelId>> | LayoutStoreState<TPanelId>)) => void): LayoutStoreState<TPanelId> => ({
    layout: initialLayout,

    setAreaPanel: (areaId, panelId) =>
      set((state) => ({
        layout: updateNode(state.layout, areaId, (node) =>
          node.type === 'leaf' ? { ...node, panelId } : node,
        ),
      })),

    splitArea: (areaId, direction, insertBefore = false, initialRatio = 0.5) => {
      let result: SplitResult | null = null

      set((state) => ({
        layout: updateNode(state.layout, areaId, (node) => {
          if (node.type !== 'leaf') {
            return node
          }

          const newAreaId = genId()
          const splitId = genId()
          const newLeaf = { type: 'leaf', id: newAreaId, panelId: node.panelId } as const

          result = { splitId, newAreaId }

          return {
            type: 'split',
            id: splitId,
            direction,
            ratio: Math.max(0, Math.min(1, initialRatio)),
            first: insertBefore ? newLeaf : node,
            second: insertBefore ? node : newLeaf,
          }
        }),
      }))

      return result
    },

    joinArea: (keepId) =>
      set((state) => {
        const parent = findParent(state.layout, keepId)
        if (!parent) {
          return state
        }

        const kept = parent.first.id === keepId ? parent.first : parent.second
        return { layout: updateNode(state.layout, parent.id, () => kept) }
      }),

    removeArea: (targetId) =>
      set((state) => {
        if (state.layout.type !== 'split') {
          return state
        }

        return { layout: removeNode(state.layout, targetId) }
      }),

    resizeSplit: (splitId, ratio) =>
      set((state) => ({
        layout: updateNode(state.layout, splitId, (node) =>
          node.type === 'split' ? { ...node, ratio: Math.max(0, Math.min(1, ratio)) } : node,
        ),
      })),

    resetLayout: () => set({ layout: initialLayout }),

    moveArea: (sourceId, targetId, direction, insertBefore) =>
      set((state) => {
        if (sourceId === targetId) return state
        // Can't move when source is the only leaf (single-leaf layout)
        if (state.layout.type === 'leaf') return state

        const sourceLeaf = findLeaf(state.layout, sourceId)
        if (!sourceLeaf) return state

        // First split the target, inserting a new leaf with source's panelId
        let newAreaId: string | null = null
        let newLayout = updateNode(state.layout, targetId, (node) => {
          if (node.type !== 'leaf') return node
          const nId = genId()
          const sId = genId()
          newAreaId = nId
          const newLeaf: LayoutLeaf<TPanelId> = { type: 'leaf', id: nId, panelId: sourceLeaf.panelId }
          const split: LayoutSplit<TPanelId> = {
            type: 'split',
            id: sId,
            direction,
            ratio: 0.5,
            first: insertBefore ? newLeaf : node,
            second: insertBefore ? node : newLeaf,
          }
          return split
        })

        if (!newAreaId) return state

        // Then remove the source area
        if (newLayout.type === 'split') {
          newLayout = removeNode(newLayout, sourceId)
        }

        return { layout: newLayout }
      }),
  })
}

/** Options accepted by `createLayoutStore`. */
export interface CreateLayoutStoreOptions<TPanelId extends string = string> {
  initialLayout: LayoutNode<TPanelId>
  persistence?: LayoutPersistenceOptions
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

/**
 * Creates a vanilla store (no external state library) that manages the layout tree.
 *
 * @param options.initialLayout - The default layout tree used on first render and after `resetLayout`.
 * @param options.persistence - Optional storage key and `Storage` implementation for persisting the layout.
 * @returns A store compatible with `<PaneweaveLayout>`.
 */
export function createLayoutStore<TPanelId extends string>({
  initialLayout,
  persistence,
}: CreateLayoutStoreOptions<TPanelId>): LayoutStore<TPanelId> {
  const storage = persistence?.storage ?? globalThis.localStorage
  const listeners = new Set<() => void>()

  let layout: LayoutNode<TPanelId> = persistence
    ? (readPersistedLayout<TPanelId>(storage, persistence.storageKey) ?? initialLayout)
    : initialLayout

  const persist = (): void => {
    if (!persistence) return
    try { storage.setItem(persistence.storageKey, JSON.stringify(layout)) } catch { /* best effort */ }
  }

  const notify = (): void => { listeners.forEach((l) => l()) }

  const stateCreator = createStateCreator<TPanelId>(initialLayout)

  const set = (
    partial:
      | Partial<LayoutStoreState<TPanelId>>
      | ((s: LayoutStoreState<TPanelId>) => Partial<LayoutStoreState<TPanelId>> | LayoutStoreState<TPanelId>),
  ): void => {
    const resolved = typeof partial === 'function' ? partial(snapshot()) : partial
    if (resolved.layout !== undefined) {
      layout = resolved.layout
      persist()
      cachedSnapshot = null
      notify()
    }
  }

  const actions = stateCreator(set)

  let cachedSnapshot: LayoutStoreState<TPanelId> | null = null
  const snapshot = (): LayoutStoreState<TPanelId> => {
    if (!cachedSnapshot) cachedSnapshot = { ...actions, layout }
    return cachedSnapshot
  }

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }

  const useLayoutStore = (<TSelected,>(
    selector: (state: LayoutStoreState<TPanelId>) => TSelected,
  ): TSelected => {
    useSyncExternalStore(subscribe, snapshot, snapshot)
    return selector(snapshot())
  }) as LayoutStore<TPanelId>

  useLayoutStore.getState = () => snapshot()
  useLayoutStore.setState = (partial, replace = false) => {
    const resolved = typeof partial === 'function' ? partial(snapshot()) : partial
    if (replace) {
      if (resolved.layout) { layout = resolved.layout; persist(); notify() }
      return
    }
    if (resolved.layout) { layout = resolved.layout; persist(); notify() }
  }

  return useLayoutStore
}

/**
 * Returns the id of the first leaf in traversal order whose `panelId` matches.
 *
 * @returns The leaf's `id`, or `null` if not found.
 */
export function findFirstLeafByPanelId<TPanelId extends string>(node: LayoutNode<TPanelId>, panelId: TPanelId): string | null {
  if (node.type === 'leaf') {
    return node.panelId === panelId ? node.id : null
  }

  return findFirstLeafByPanelId(node.first, panelId) ?? findFirstLeafByPanelId(node.second, panelId)
}

/**
 * Returns the id of the first leaf on the given side of `areaId`, or `null` if none exists.
 *
 * Useful for moving focus between adjacent panels.
 */
export function findSiblingId<TPanelId extends string>(
  root: LayoutNode<TPanelId>,
  areaId: string,
  side: 'right' | 'left' | 'above' | 'below',
): string | null {
  const parent = findParent(root, areaId)
  if (!parent) {
    return null
  }

  if (side === 'right' && parent.direction === 'vertical' && parent.first.id === areaId) {
    return firstLeafId(parent.second)
  }

  if (side === 'left' && parent.direction === 'vertical' && parent.second.id === areaId) {
    return firstLeafId(parent.first)
  }

  if (side === 'below' && parent.direction === 'horizontal' && parent.first.id === areaId) {
    return firstLeafId(parent.second)
  }

  if (side === 'above' && parent.direction === 'horizontal' && parent.second.id === areaId) {
    return firstLeafId(parent.first)
  }

  return null
}

/**
 * Returns the id of the vertical split that controls the right edge of `areaId`.
 *
 * Used by the corner handle to resize an adjacent split when dragging right.
 */
export function findRightResizeSplit<TPanelId extends string>(root: LayoutNode<TPanelId>, areaId: string): string | null {
  if (root.type !== 'split') {
    return null
  }

  if (root.direction === 'vertical' && containsArea(root.first, areaId)) {
    const nested = findRightResizeSplit(root.first, areaId)
    return nested ?? root.id
  }

  if (containsArea(root.first, areaId)) {
    return findRightResizeSplit(root.first, areaId)
  }

  if (containsArea(root.second, areaId)) {
    return findRightResizeSplit(root.second, areaId)
  }

  return null
}

/**
 * Returns the id of the horizontal split that controls the top edge of `areaId`.
 *
 * Used by the corner handle to resize an adjacent split when dragging upward.
 */
export function findTopResizeSplit<TPanelId extends string>(root: LayoutNode<TPanelId>, areaId: string): string | null {
  if (root.type !== 'split') {
    return null
  }

  if (root.direction === 'horizontal' && containsArea(root.second, areaId)) {
    const nested = findTopResizeSplit(root.second, areaId)
    return nested ?? root.id
  }

  if (containsArea(root.first, areaId)) {
    return findTopResizeSplit(root.first, areaId)
  }

  if (containsArea(root.second, areaId)) {
    return findTopResizeSplit(root.second, areaId)
  }

  return null
}

/**
 * Returns the id of the vertical split that controls the left edge of `areaId`.
 *
 * Used by corner handles positioned on the left side when dragging outward.
 */
export function findLeftResizeSplit<TPanelId extends string>(root: LayoutNode<TPanelId>, areaId: string): string | null {
  if (root.type !== 'split') {
    return null
  }

  if (root.direction === 'vertical' && containsArea(root.second, areaId)) {
    const nested = findLeftResizeSplit(root.second, areaId)
    return nested ?? root.id
  }

  if (containsArea(root.first, areaId)) {
    return findLeftResizeSplit(root.first, areaId)
  }

  if (containsArea(root.second, areaId)) {
    return findLeftResizeSplit(root.second, areaId)
  }

  return null
}

/**
 * Returns the id of the horizontal split that controls the bottom edge of `areaId`.
 *
 * Used by corner handles positioned on the bottom side when dragging outward.
 */
export function findBottomResizeSplit<TPanelId extends string>(root: LayoutNode<TPanelId>, areaId: string): string | null {
  if (root.type !== 'split') {
    return null
  }

  if (root.direction === 'horizontal' && containsArea(root.first, areaId)) {
    const nested = findBottomResizeSplit(root.first, areaId)
    return nested ?? root.id
  }

  if (containsArea(root.first, areaId)) {
    return findBottomResizeSplit(root.first, areaId)
  }

  if (containsArea(root.second, areaId)) {
    return findBottomResizeSplit(root.second, areaId)
  }

  return null
}

/** Looks up a split node by id in the layout tree. */
export function findSplitNode<TPanelId extends string>(root: LayoutNode<TPanelId>, splitId: string): LayoutSplit<TPanelId> | null {
  if (root.type !== 'split') {
    return null
  }

  if (root.id === splitId) {
    return root
  }

  return findSplitNode(root.first, splitId) ?? findSplitNode(root.second, splitId)
}
