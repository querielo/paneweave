import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createLayoutStore,
  findFirstLeafByPanelId,
  findRightResizeSplit,
  findSplitNode,
  findTopResizeSplit,
} from '../dist/zustand.js'

function createInitialLayout() {
  return {
    type: 'split',
    id: 'root',
    direction: 'vertical',
    ratio: 0.6,
    first: {
      type: 'split',
      id: 'left-column',
      direction: 'horizontal',
      ratio: 0.4,
      first: { type: 'leaf', id: 'canvas', panelId: 'canvas' },
      second: { type: 'leaf', id: 'inspector', panelId: 'inspector' },
    },
    second: { type: 'leaf', id: 'assets', panelId: 'assets' },
  }
}

test('setAreaPanel updates the leaf panel id', () => {
  const store = createLayoutStore({ initialLayout: createInitialLayout() })

  store.getState().setAreaPanel('assets', 'logs')

  assert.equal(store.getState().layout.second.panelId, 'logs')
})

test('splitArea creates a new split and clones the existing panel id into the new leaf', () => {
  const store = createLayoutStore({ initialLayout: createInitialLayout() })

  const result = store.getState().splitArea('assets', 'horizontal', true, 0.25)

  assert.ok(result)
  const split = findSplitNode(store.getState().layout, result.splitId)
  assert.ok(split)
  assert.equal(split.direction, 'horizontal')
  assert.equal(split.ratio, 0.25)
  assert.equal(split.first.type, 'leaf')
  assert.equal(split.second.type, 'leaf')
  assert.equal(split.first.panelId, 'assets')
  assert.equal(split.second.panelId, 'assets')
})

test('joinArea collapses the parent split to the kept leaf', () => {
  const store = createLayoutStore({ initialLayout: createInitialLayout() })

  store.getState().joinArea('assets')

  assert.equal(store.getState().layout.type, 'leaf')
  assert.equal(store.getState().layout.id, 'assets')
})

test('resizeSplit clamps the ratio to the 0..1 range', () => {
  const store = createLayoutStore({ initialLayout: createInitialLayout() })

  store.getState().resizeSplit('root', 4)
  assert.equal(store.getState().layout.ratio, 1)

  store.getState().resizeSplit('root', -2)
  assert.equal(store.getState().layout.ratio, 0)
})

test('findFirstLeafByPanelId returns the first matching leaf in traversal order', () => {
  const layout = createInitialLayout()

  assert.equal(findFirstLeafByPanelId(layout, 'canvas'), 'canvas')
  assert.equal(findFirstLeafByPanelId(layout, 'assets'), 'assets')
  assert.equal(findFirstLeafByPanelId(layout, 'missing'), null)
})

test('resize helper lookup finds the correct controlling splits', () => {
  const layout = createInitialLayout()

  assert.equal(findRightResizeSplit(layout, 'canvas'), 'root')
  assert.equal(findTopResizeSplit(layout, 'inspector'), 'left-column')
})