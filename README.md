# Mimir

Mimir is a local-first bidirectional Mermaid editor for a constrained flowchart subset.

It is built around one idea: knowledge extracted from structure, two ways. You can edit Mermaid text directly, inspect a Mermaid render, and edit the same underlying graph visually on a canvas. Visual edits regenerate Mermaid from an internal graph model instead of trying to patch strings in place.

Mimir is designed to feel practical rather than magical:

- Mermaid text is still the durable structural format.
- The canvas is a readable explanation of that structure.
- Unsupported Mermaid syntax is preserved instead of silently rewritten.

The canvas now has two first-class layout modes:

- `Readable Layout` is the default. It auto-arranges the graph for legibility with directional spacing tuned to the Mermaid flow direction.
- `Freeform Layout` lets you drag nodes manually without changing Mermaid structure.

## Features

- Vite + React + TypeScript frontend
- Ant Design UI
- dark mode default with theme toggle
- Mermaid text editor
- Mermaid preview tab
- Visual canvas editor powered by React Flow
- directed readable auto-layout powered by dagre
- Local persistence in browser storage
- Copy and export Mermaid text
- Import `.mmd`, `.txt`, or `.mermaid` files

## Supported Mermaid subset

Mimir’s editable subset is intentionally narrow:

- `flowchart TB`
- `flowchart TD`
- `flowchart LR`
- nodes with ids
- node labels
- edges using `-->`
- simple edge labels using `-->|label|`
- basic node shapes:
  - rectangle: `A[Label]`
  - round: `A(Label)`
  - stadium: `A([Label])`
  - diamond: `A{Label}`
  - subroutine: `A[[Label]]`

## Trust model

- Mermaid text is the structural source for round-tripping.
- Canvas positions are editor-local metadata and are not written into Mermaid.
- Unsupported syntax is preserved in the source editor.
- When unsupported syntax is present, visual editing becomes read-only instead of dropping information.

## Known limitations

- Mimir does not attempt full Mermaid grammar support.
- Unsupported lines are preserved in the text editor and disable visual editing.
- Node positions and layout mode are editor-local only and are not serialized into Mermaid text.
- Mermaid output is normalized when generated from the graph model, so original formatting is not preserved after visual edits.
- Comments, subgraphs, styling directives, alternate edge syntaxes, and non-flowchart diagram types are outside the MVP subset.
- Readable layout is optimized for clarity, not Mermaid layout parity.

## How round-tripping works

1. Mermaid text is parsed into an internal `GraphDocument`.
2. Separate editor-local layout metadata stores readable/freeform node positions.
3. The graph document drives Mermaid generation, while layout metadata drives canvas placement.
4. Text edits update the graph when the input stays inside the supported subset.
5. Visual edits mutate graph structure or editor-local layout separately, depending on the action.
6. If the text contains unsupported syntax, Mimir preserves the source text, warns clearly, and switches the visual editor to read-only mode so unsupported content is not silently lost.

## License

MIT. See [LICENSE](./LICENSE).

## Development

```bash
npm install
npm run dev
```
