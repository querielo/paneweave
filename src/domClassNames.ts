const DEFAULT_PREFIX = 'paneweave-layout'

export interface PaneweaveDomClassNames {
  rootClassName: string
  splitClassName: string
  splitVerticalClassName: string
  splitHorizontalClassName: string
  resizeHandleClassName: string
  resizeHandleVerticalClassName: string
  resizeHandleHorizontalClassName: string
  areaClassName: string
  headerClassName: string
  selectorClassName: string
  selectorTriggerClassName: string
  selectorArrowClassName: string
  selectorMenuClassName: string
  selectorOptionClassName: string
  headerSpacerClassName: string
  contentClassName: string
  cornerHandleClassName: string
  dropOverlayClassName: string
  rootSelector: string
  splitSelector: string
  selectorSelector: string
  cornerHandleSelector: string
}

export interface PaneweaveDomClassOptions {
  classNamePrefix?: string
  includeDefaultClassNames?: boolean
}

function composeSlotClass(prefix: string, slot: string) {
  return `${prefix}-${slot}`
}

function composeClassName(prefix: string, slot: string, includeDefaultClassNames: boolean) {
  const custom = composeSlotClass(prefix, slot)
  const defaultClass = composeSlotClass(DEFAULT_PREFIX, slot)

  if (!includeDefaultClassNames || custom === defaultClass) {
    return custom
  }

  return `${defaultClass} ${custom}`
}

export function createPaneweaveDomClassNames(options: PaneweaveDomClassOptions = {}): PaneweaveDomClassNames {
  const {
    classNamePrefix = DEFAULT_PREFIX,
    includeDefaultClassNames = false,
  } = options

  return {
    rootClassName: composeClassName(classNamePrefix, 'root', includeDefaultClassNames),
    splitClassName: composeClassName(classNamePrefix, 'split', includeDefaultClassNames),
    splitVerticalClassName: composeClassName(classNamePrefix, 'split-v', includeDefaultClassNames),
    splitHorizontalClassName: composeClassName(classNamePrefix, 'split-h', includeDefaultClassNames),
    resizeHandleClassName: composeClassName(classNamePrefix, 'resize-handle', includeDefaultClassNames),
    resizeHandleVerticalClassName: composeClassName(classNamePrefix, 'resize-handle-v', includeDefaultClassNames),
    resizeHandleHorizontalClassName: composeClassName(classNamePrefix, 'resize-handle-h', includeDefaultClassNames),
    areaClassName: composeClassName(classNamePrefix, 'area', includeDefaultClassNames),
    headerClassName: composeClassName(classNamePrefix, 'header', includeDefaultClassNames),
    selectorClassName: composeClassName(classNamePrefix, 'selector', includeDefaultClassNames),
    selectorTriggerClassName: composeClassName(classNamePrefix, 'selector-trigger', includeDefaultClassNames),
    selectorArrowClassName: composeClassName(classNamePrefix, 'selector-arrow', includeDefaultClassNames),
    selectorMenuClassName: composeClassName(classNamePrefix, 'selector-menu', includeDefaultClassNames),
    selectorOptionClassName: composeClassName(classNamePrefix, 'selector-option', includeDefaultClassNames),
    headerSpacerClassName: composeClassName(classNamePrefix, 'header-spacer', includeDefaultClassNames),
    contentClassName: composeClassName(classNamePrefix, 'content', includeDefaultClassNames),
    cornerHandleClassName: composeClassName(classNamePrefix, 'corner-handle', includeDefaultClassNames),
    dropOverlayClassName: composeClassName(classNamePrefix, 'drop-overlay', includeDefaultClassNames),
    rootSelector: `.${composeSlotClass(classNamePrefix, 'root')}`,
    splitSelector: `.${composeSlotClass(classNamePrefix, 'split')}`,
    selectorSelector: `.${composeSlotClass(classNamePrefix, 'selector')}`,
    cornerHandleSelector: `.${composeSlotClass(classNamePrefix, 'corner-handle')}`,
  }
}
