import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { JSDOM } from 'jsdom'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { PaneweaveLayout } from '../dist/index.js'
import { createLayoutStore } from '../dist/index.js'

function createPointerEvent(window, type, init = {}) {
  const event = new window.MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.clientX ?? 0,
    clientY: init.clientY ?? 0,
  })
  Object.defineProperty(event, 'pointerId', {
    configurable: true,
    value: init.pointerId ?? 1,
  })
  return event
}

function createDragEvent(window, type, init = {}) {
  const event = new window.Event(type, { bubbles: true, cancelable: true })
  const dataTransfer = init.dataTransfer ?? {
    effectAllowed: 'all',
    dropEffect: 'none',
  }
  Object.defineProperty(event, 'dataTransfer', {
    configurable: true,
    value: dataTransfer,
  })
  Object.defineProperty(event, 'clientX', {
    configurable: true,
    value: init.clientX ?? 0,
  })
  Object.defineProperty(event, 'clientY', {
    configurable: true,
    value: init.clientY ?? 0,
  })
  return event
}

function installDom() {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    pretendToBeVisual: true,
  })
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.Node = dom.window.Node
  globalThis.MouseEvent = dom.window.MouseEvent
  globalThis.Event = dom.window.Event
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: dom.window.navigator,
  })
  globalThis.getComputedStyle = dom.window.getComputedStyle
  globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)

  if (!dom.window.HTMLElement.prototype.setPointerCapture) {
    dom.window.HTMLElement.prototype.setPointerCapture = function setPointerCapture() {}
  }

  if (!dom.window.HTMLElement.prototype.releasePointerCapture) {
    dom.window.HTMLElement.prototype.releasePointerCapture = function releasePointerCapture() {}
  }

  return dom
}

function cleanupDom(dom) {
  dom.window.close()
  delete globalThis.window
  delete globalThis.document
  delete globalThis.HTMLElement
  delete globalThis.Node
  delete globalThis.MouseEvent
  delete globalThis.Event
  delete globalThis.navigator
  delete globalThis.getComputedStyle
  delete globalThis.requestAnimationFrame
  delete globalThis.cancelAnimationFrame
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
}

function renderLayout({ initialLayout, panelDefinitions, cornerHandles, cornerHandleIcon, cornerHandleIcons }) {
  const store = createLayoutStore({ initialLayout })
  const dom = installDom()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  act(() => {
    root.render(
      React.createElement(PaneweaveLayout, {
        store,
        panelDefinitions,
        panelContext: {},
        cornerHandles,
        cornerHandleIcon,
        cornerHandleIcons,
      }),
    )
  })

  return {
    dom,
    container,
    root,
    store,
    cleanup() {
      act(() => {
        root.unmount()
      })
      container.remove()
      cleanupDom(dom)
    },
  }
}

const panelDefinitions = [
  { id: 'left', label: 'Left', render: () => React.createElement('div', null, 'Left') },
  { id: 'right', label: 'Right', render: () => React.createElement('div', null, 'Right') },
  { id: 'aux', label: 'Aux', render: () => React.createElement('div', null, 'Aux') },
]

test('resize handle drag updates split ratio from pointer movement', async () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'split',
      id: 'root',
      direction: 'vertical',
      ratio: 0.5,
      first: { type: 'leaf', id: 'left-pane', panelId: 'left' },
      second: { type: 'leaf', id: 'right-pane', panelId: 'right' },
    },
    panelDefinitions,
  })

  try {
    const split = rendered.container.querySelector('.paneweave-layout-split')
    const handle = rendered.container.querySelector('.paneweave-layout-resize-handle-v')
    assert.ok(split)
    assert.ok(handle)

    split.getBoundingClientRect = () => ({
      width: 200,
      height: 120,
      left: 0,
      top: 0,
      right: 200,
      bottom: 120,
      x: 0,
      y: 0,
      toJSON() { return {} },
    })

    await act(async () => {
      handle.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointerdown', { clientX: 100, clientY: 10 }))
      handle.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointermove', { clientX: 150, clientY: 10 }))
      handle.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointerup', { clientX: 150, clientY: 10 }))
    })

    assert.equal(rendered.store.getState().layout.type, 'split')
    assert.equal(rendered.store.getState().layout.ratio, 0.75)
  } finally {
    rendered.cleanup()
  }
})

test('corner handle drag creates a new split when dragged far enough', async () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
  })

  try {
    const area = rendered.container.querySelector('[data-area-id="single-pane"]')
    const cornerHandle = rendered.container.querySelector('.paneweave-layout-corner-handle')
    assert.ok(area)
    assert.ok(cornerHandle)

    area.getBoundingClientRect = () => ({
      width: 240,
      height: 120,
      left: 0,
      top: 0,
      right: 240,
      bottom: 120,
      x: 0,
      y: 0,
      toJSON() { return {} },
    })

    await act(async () => {
      cornerHandle.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointerdown', { clientX: 120, clientY: 40 }))
      window.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointermove', { clientX: 70, clientY: 40 }))
      window.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointerup', { clientX: 70, clientY: 40 }))
    })

    const layout = rendered.store.getState().layout
    assert.equal(layout.type, 'split')
    assert.equal(layout.direction, 'vertical')
    assert.equal(layout.first.type, 'leaf')
    assert.equal(layout.second.type, 'leaf')
  } finally {
    rendered.cleanup()
  }
})

test('corner handle removes the preview area when the created pane is too small', async () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
  })

  try {
    const area = rendered.container.querySelector('[data-area-id="single-pane"]')
    const cornerHandle = rendered.container.querySelector('.paneweave-layout-corner-handle')
    assert.ok(area)
    assert.ok(cornerHandle)

    area.getBoundingClientRect = () => ({
      width: 240,
      height: 120,
      left: 0,
      top: 0,
      right: 240,
      bottom: 120,
      x: 0,
      y: 0,
      toJSON() { return {} },
    })

    await act(async () => {
      cornerHandle.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointerdown', { clientX: 120, clientY: 40 }))
      window.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointermove', { clientX: 111, clientY: 40 }))
      window.dispatchEvent(createPointerEvent(rendered.dom.window, 'pointerup', { clientX: 111, clientY: 40 }))
    })

    const layout = rendered.store.getState().layout
    assert.equal(layout.type, 'leaf')
    assert.equal(layout.id, 'single-pane')
  } finally {
    rendered.cleanup()
  }
})

test('layout renders area header controls and panel content', () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
  })

  try {
    const section = rendered.container.querySelector('[data-area-id="single-pane"]')
    const trigger = rendered.container.querySelector('.paneweave-layout-selector-trigger')
    const corner = rendered.container.querySelector('.paneweave-layout-corner-handle')
    assert.ok(section)
    assert.ok(trigger)
    assert.ok(corner)
    assert.equal(section.getAttribute('data-panel-id'), 'left')
    assert.match(rendered.container.textContent ?? '', /Left/)
  } finally {
    rendered.cleanup()
  }
})

test('layout can render corner controls in all 4 corners', () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
    cornerHandles: 'all',
  })

  try {
    const corners = rendered.container.querySelectorAll('.paneweave-layout-corner-handle')
    assert.equal(corners.length, 4)

    const positions = Array.from(corners).map((node) => node.getAttribute('data-corner-position'))
    assert.deepEqual(positions.sort(), ['bottom-left', 'bottom-right', 'top-left', 'top-right'])
  } finally {
    rendered.cleanup()
  }
})

test('layout supports custom corner handle icon renderer', () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
    cornerHandles: ['top-left', 'bottom-right'],
    cornerHandleIcon: (position) => React.createElement('span', { 'data-test-corner-icon': position }, position === 'top-left' ? 'A' : 'B'),
  })

  try {
    const icons = rendered.container.querySelectorAll('[data-test-corner-icon]')
    assert.equal(icons.length, 2)
    assert.equal(icons[0].textContent, 'A')
    assert.equal(icons[1].textContent, 'B')
  } finally {
    rendered.cleanup()
  }
})

test('layout supports different icons per corner with icon map', () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
    cornerHandles: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    cornerHandleIcons: {
      'top-left': React.createElement('span', { 'data-test-corner-icon': 'top-left' }, 'TL'),
      'top-right': React.createElement('span', { 'data-test-corner-icon': 'top-right' }, 'TR'),
      'bottom-left': React.createElement('span', { 'data-test-corner-icon': 'bottom-left' }, 'BL'),
      'bottom-right': React.createElement('span', { 'data-test-corner-icon': 'bottom-right' }, 'BR'),
    },
  })

  try {
    const icons = rendered.container.querySelectorAll('[data-test-corner-icon]')
    assert.equal(icons.length, 4)
    assert.deepEqual(
      Array.from(icons).map((node) => node.textContent).sort(),
      ['BL', 'BR', 'TL', 'TR'],
    )
  } finally {
    rendered.cleanup()
  }
})

test('panel selector changes panel id and re-renders content', async () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'leaf',
      id: 'single-pane',
      panelId: 'left',
    },
    panelDefinitions,
  })

  try {
    const trigger = rendered.container.querySelector('.paneweave-layout-selector-trigger')
    assert.ok(trigger)

    await act(async () => {
      trigger.dispatchEvent(new rendered.dom.window.MouseEvent('click', { bubbles: true }))
    })

    const auxButton = Array.from(rendered.container.querySelectorAll('.paneweave-layout-selector-option')).find(
      (node) => node.textContent?.trim() === 'Aux',
    )
    assert.ok(auxButton)

    await act(async () => {
      auxButton.dispatchEvent(new rendered.dom.window.MouseEvent('click', { bubbles: true }))
    })

    assert.equal(rendered.store.getState().layout.type, 'leaf')
    assert.equal(rendered.store.getState().layout.panelId, 'aux')
    assert.match(rendered.container.textContent ?? '', /Aux/)
  } finally {
    rendered.cleanup()
  }
})

test('drag and drop on panel header moves source panel next to target', async () => {
  const rendered = renderLayout({
    initialLayout: {
      type: 'split',
      id: 'root',
      direction: 'vertical',
      ratio: 0.5,
      first: { type: 'leaf', id: 'left-pane', panelId: 'left' },
      second: { type: 'leaf', id: 'right-pane', panelId: 'right' },
    },
    panelDefinitions,
  })

  try {
    const headers = rendered.container.querySelectorAll('.paneweave-layout-header')
    assert.equal(headers.length, 2)
    const sourceHeader = headers[0]
    const targetSection = rendered.container.querySelector('[data-area-id="right-pane"]')
    assert.ok(targetSection)

    targetSection.getBoundingClientRect = () => ({
      width: 200,
      height: 120,
      left: 0,
      top: 0,
      right: 200,
      bottom: 120,
      x: 0,
      y: 0,
      toJSON() { return {} },
    })

    const dataTransfer = { effectAllowed: 'all', dropEffect: 'move' }
    await act(async () => {
      sourceHeader.dispatchEvent(createDragEvent(rendered.dom.window, 'dragstart', { dataTransfer }))
      targetSection.dispatchEvent(createDragEvent(rendered.dom.window, 'dragover', { dataTransfer, clientX: 10, clientY: 60 }))
      targetSection.dispatchEvent(createDragEvent(rendered.dom.window, 'drop', { dataTransfer, clientX: 10, clientY: 60 }))
      sourceHeader.dispatchEvent(createDragEvent(rendered.dom.window, 'dragend', { dataTransfer }))
    })

    const layout = rendered.store.getState().layout
    assert.equal(layout.type, 'split')
    const leftLeaf = layout.type === 'split' ? layout.first : null
    assert.equal(leftLeaf?.type, 'leaf')
    assert.equal(leftLeaf?.panelId, 'left')
  } finally {
    rendered.cleanup()
  }
})
