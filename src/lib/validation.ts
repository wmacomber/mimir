import type { GraphDocument, ParseWarning } from '../types/graph';

export function validateGraphDocument(graph: GraphDocument): ParseWarning[] {
  const warnings: ParseWarning[] = [];

  const duplicateNodeIds = graph.nodes
    .map((node) => node.id)
    .filter((id, index, ids) => ids.indexOf(id) !== index);

  if (duplicateNodeIds.length > 0) {
    warnings.push({
      message: `Duplicate node ids found: ${Array.from(new Set(duplicateNodeIds)).join(', ')}.`,
    });
  }

  const edgeSet = new Set<string>();
  const duplicateEdges: string[] = [];
  graph.edges.forEach((edge) => {
    const key = `${edge.source}|${edge.target}|${edge.label ?? ''}`;
    if (edgeSet.has(key)) {
      duplicateEdges.push(key);
    }
    edgeSet.add(key);
  });

  if (duplicateEdges.length > 0) {
    warnings.push({
      message: 'Duplicate edges are present. Mermaid output will preserve them, but the diagram may look redundant.',
    });
  }

  return warnings;
}
