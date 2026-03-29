import dagre from 'dagre';
import type { GraphDocument, GraphNode, NodeShape, Position } from '../types/graph';

export type LayoutMode = 'readable' | 'freeform';
export type ThemeMode = 'dark' | 'light';

export interface LayoutMetadata {
  freeformPositions: Record<string, Position>;
}

export function getStructureFingerprint(graph: GraphDocument): string {
  const nodePart = [...graph.nodes]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((node) => `${node.id}:${node.shape}:${node.label}`)
    .join('|');

  const edgePart = [...graph.edges]
    .sort((left, right) =>
      `${left.source}:${left.target}:${left.label ?? ''}`.localeCompare(
        `${right.source}:${right.target}:${right.label ?? ''}`,
      ),
    )
    .map((edge) => `${edge.source}->${edge.target}:${edge.label ?? ''}`)
    .join('|');

  return `${graph.direction}::${nodePart}::${edgePart}`;
}

interface LayoutTuning {
  ranksep: number;
  nodesep: number;
  marginx: number;
  marginy: number;
}

const READABLE_LAYOUT_TUNING: LayoutTuning = {
  ranksep: 120,
  nodesep: 84,
  marginx: 72,
  marginy: 72,
};

function estimateNodeWidth(node: GraphNode): number {
  if (node.shape === 'diamond') {
    return 168;
  }

  const estimated = Math.min(280, Math.max(176, node.label.length * 8 + 72));
  return estimated;
}

function estimateNodeHeight(shape: NodeShape): number {
  if (shape === 'diamond') {
    return 132;
  }

  if (shape === 'stadium') {
    return 86;
  }

  return 78;
}

export function defaultPosition(index: number): Position {
  return {
    x: 80 + (index % 3) * 240,
    y: 80 + Math.floor(index / 3) * 160,
  };
}

export function buildReadableLayout(graph: GraphDocument): Record<string, Position> {
  if (graph.nodes.length === 0) {
    return {};
  }

  const dagreGraph = new dagre.graphlib.Graph();
  const tuning = READABLE_LAYOUT_TUNING;

  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    rankdir: graph.direction === 'LR' ? 'LR' : 'TB',
    ranksep: tuning.ranksep,
    nodesep: tuning.nodesep,
    marginx: tuning.marginx,
    marginy: tuning.marginy,
  });

  graph.nodes.forEach((node) => {
    dagreGraph.setNode(node.id, {
      width: estimateNodeWidth(node),
      height: estimateNodeHeight(node.shape),
    });
  });

  graph.edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  return Object.fromEntries(
    graph.nodes.map((node, index) => {
      const laidOutNode = dagreGraph.node(node.id);
      if (!laidOutNode) {
        return [node.id, defaultPosition(index)];
      }

      return [
        node.id,
        {
          x: laidOutNode.x - laidOutNode.width / 2,
          y: laidOutNode.y - laidOutNode.height / 2,
        },
      ];
    }),
  );
}

export function normalizeFreeformPositions(
  graph: GraphDocument,
  existingPositions: Record<string, Position>,
  fallbackPositions: Record<string, Position>,
): Record<string, Position> {
  return Object.fromEntries(
    graph.nodes.map((node, index) => [
      node.id,
      existingPositions[node.id] ?? fallbackPositions[node.id] ?? defaultPosition(index),
    ]),
  );
}
