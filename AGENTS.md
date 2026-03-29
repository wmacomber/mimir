# Mimir Agent Notes

## Product intent

Mimir is a local-first bidirectional Mermaid editor. The product emphasis is practical readability and trustworthy round-tripping for a constrained Mermaid flowchart subset, not full Mermaid coverage.

The canvas is a visual explanation of structure, not just a drag-and-drop surface.

## Supported editable subset

Editable MVP subset:

- `flowchart TB`
- `flowchart TD`
- `flowchart LR`
- nodes with ids
- node labels
- `-->` edges
- simple edge labels with `-->|label|`
- basic node shapes:
  - rectangle
  - round
  - stadium
  - diamond
  - subroutine

Unsupported syntax must never be silently discarded.

## Architecture

Keep these layers separate:

1. Mermaid text
2. Internal `GraphDocument`
3. Editor-local layout metadata

`GraphDocument` is the structural model used for parsing and Mermaid generation.

Layout metadata is not part of Mermaid output. It exists only for the visual editor:

- readable auto-layout positions
- freeform positions
- layout mode and density preferences

Do not re-introduce node coordinates into `GraphDocument`.

## Trust rules

- Unsupported Mermaid syntax must remain preserved in the source pane.
- When unsupported syntax is present, visual editing must become read-only.
- Do not claim exact Mermaid parity when layout or formatting is only approximate.
- Mermaid text remains the structural round-trip format.
- Visual positions are convenience metadata only.

## Persistence rules

Persist editor state in `localStorage`.

Current persisted concerns:

- `sourceText`
- `themeMode`
- `layoutMode`
- `spacingDensity`
- `freeformPositions`
- `structureFingerprint`

`structureFingerprint` must be derived from normalized graph semantics, not Mermaid-rendered output. It should reflect:

- graph direction
- node ids
- node labels
- node shapes
- edges and edge labels

Use the fingerprint to decide how confidently stored freeform layout belongs to the current graph structure. Preserve positions for surviving node ids when possible; assign new nodes fresh positions from readable layout.

Readable layout should always recompute from current graph structure.

## UI expectations

- Dark mode is the default and should stay visually aligned with `macomber.tech`.
- Healthy tool state should use quiet status chips, not large success alerts.
- Warnings and errors should be visually stronger than normal state.
- The workspace should dominate the page; avoid reintroducing large marketing or explainer blocks above the tool.
- Prefer compact, useful controls over decorative chrome.

## Key files

- `src/App.tsx`: app-level state, persistence, mode switching
- `src/lib/parseMermaid.ts`: constrained Mermaid parser
- `src/lib/generateMermaid.ts`: Mermaid generation from graph structure
- `src/lib/layout.ts`: readable layout, freeform persistence helpers, structure fingerprint
- `src/components/DiagramCanvas.tsx`: main visual editor
- `src/components/WarningBanner.tsx`: warning/error-only messaging
- `src/types/graph.ts`: structural graph types

## Development

Install dependencies:

```bash
npm install
```

Run locally:

```bash
npm run dev
```

Verify production build:

```bash
npm run build
```

## Implementation guidance

- Prefer straightforward logic over clever abstractions.
- When changing persistence, protect compatibility with older saved state where reasonable.
- When adjusting layout behavior, optimize for scanability first.
- When adding new Mermaid support, expand parser/generator/validation together.
