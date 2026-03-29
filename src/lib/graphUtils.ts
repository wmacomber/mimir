import type { GraphEdge, GraphNode, NodeShape } from '../types/graph';

export function createNode(id: string, label?: string, shape: NodeShape = 'rect'): GraphNode {
  return {
    id,
    label: label?.trim() || id,
    shape,
  };
}

export function createEdge(source: string, target: string, label?: string, index = 0): GraphEdge {
  return {
    id: `edge-${source}-${target}-${index}`,
    source,
    target,
    label: label?.trim() || undefined,
  };
}
