# Copilot Instructions

## Scope

These instructions apply to the standalone `paneweave` package.

## Architecture

- The package is a React + TypeScript split-pane layout library.
- Public exports are defined in `src/index.ts`.
- Core tree state and helpers live in `src/store.ts`.
- Layout types live in `src/types.ts`.
- React rendering and pointer interactions live in `src/components/`.
- Runtime tests live in `tests/` and execute against the built `dist/` output.

## Editing Guidance

- Keep the package generic; do not add consumer-specific panel ids, components, or persistence keys.
- Preserve the current CSS contract in `src/styles.css` unless a change is intentional and documented.
- When changing resize or split behavior, update or add focused tests.
- Do not hand-edit `dist/`; rebuild instead.
- If package behavior changes, verify both `npm test` here and `npm run build` in `examples/zustand-react`.

## Validation

- Preferred package validation: `npm test`
- Preferred consumer validation: `cd examples/zustand-react && npm run build`

## File Map

- Public API: `src/index.ts`
- Store helpers: `src/store.ts`
- Types: `src/types.ts`
- Component runtime: `src/components/`
- Tests: `tests/`
