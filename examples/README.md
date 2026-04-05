# Examples

This folder contains standalone sample projects that consume `paneweave`.

## Available Examples

- `basic-react`: Minimal Vite + React + TypeScript app that renders a nested `PaneweaveLayout` with panel switching and persisted layout state.

## Run an Example

```bash
cd examples/basic-react
npm install
npm run dev
```

## Deploy `basic-react` To Vercel

`examples/basic-react` includes `vercel.json` and can be deployed as a Vite static app.

1. Import this repository into Vercel.
2. Set Root Directory to `examples/basic-react`.
3. Keep default commands from `vercel.json`:
	- Install: `npm install`
	- Build: `npm run build`
	- Output: `dist`

Note: this example currently resolves `paneweave` from local source aliases (`../../src/*`), so deployment works even before publishing the package to npm.
