# paneweave

## Project Overview

paneweave is a standalone React + TypeScript split-pane layout library.

- Public API entry: `src/index.ts`
- Main component: `src/components/PaneweaveLayout.tsx`
- Store and tree helpers: `src/store.ts`
- Shared types: `src/types.ts`
- Package styles: `src/styles.css`
- Runtime tests: `tests/`

## AI Quickstart

If you are an AI agent working in this repo, do this first:

1. Read `src/index.ts` to understand public exports.
2. Read `src/store.ts` and `src/types.ts` before changing behavior.
3. If changing interactions, read all files under `src/components/`.
4. Run `npm test` after meaningful code changes.
5. If runtime behavior changed, also run `cd examples/zustand-react && npm run build`.

Use this document's "Task Routing (Where To Edit)" section for task-to-file mapping and common change recipes.

## Working Agreements

- Keep the package app-agnostic; do not add consumer-specific panel logic here.
- Preserve the public package API exported from `src/index.ts` unless a change is intentional.
- Avoid editing `dist/` by hand; it is build output.
- Keep interaction changes covered by tests when modifying resize or corner-handle behavior.
- Validate both the package tests and the example app build if package runtime behavior changes.

## Task Routing (Where To Edit)

- Public API changes: `src/index.ts`
- Layout tree logic and actions: `src/store.ts`
- Type contracts and generic interfaces: `src/types.ts`
- Resize/corner drag behavior: `src/components/SplitView.tsx`, `src/components/CornerHandle.tsx`
- Area rendering and panel DnD: `src/components/AreaView.tsx`
- Recursive rendering shell: `src/components/AreaNodeRenderer.tsx`, `src/components/PaneweaveLayout.tsx`
- Styling contract and theme vars: `src/styles.css`
- Geometry/handle hit-testing: `src/findPerpendicularHandle.ts`

## Useful Commands

- Install deps: `npm install`
- Build package: `npm run build`
- Run package tests: `npm test`
- Verify example consumer: `cd examples/zustand-react && npm run build`

## Consumer Notes

The example app consumes this library through the `paneweave` import path and a source alias during local development.

- Consumer app path: `examples/zustand-react`
- App entrypoint: `examples/zustand-react/src/main.tsx`
- Example application: `examples/zustand-react/src/ExampleApp.tsx`

When changing exported behavior here, confirm the standalone package still builds and the example app still compiles against it.

## Guardrails For AI Edits

- Never hand-edit `dist/`.
- Keep JSON-serializable layout shape stable unless schema change is intentional.
- Avoid CSS class renames unless consumer impact is reviewed.
- Preserve generic type parameters (`<TPanelId extends string, TContext>` patterns).
- Prefer minimal, local edits over broad refactors.
