import type { GraphDocument, GraphNode } from '../types/graph';

function nodeToMermaid(node: GraphNode): string {
  const label = node.label || node.id;
  switch (node.shape) {
    case 'round':
      return `${node.id}(${label})`;
    case 'stadium':
      return `${node.id}([${label}])`;
    case 'diamond':
      return `${node.id}{${label}}`;
    case 'subroutine':
      return `${node.id}[[${label}]]`;
    case 'rect':
    default:
      return `${node.id}[${label}]`;
  }
}

export function generateMermaid(graph: GraphDocument): string {
  const lines: string[] = [`flowchart ${graph.direction}`];

  graph.nodes.forEach((node) => {
    lines.push(`    ${nodeToMermaid(node)}`);
  });

  graph.edges.forEach((edge) => {
    const label = edge.label?.trim();
    if (label) {
      lines.push(`    ${edge.source} -->|${label}| ${edge.target}`);
      return;
    }

    lines.push(`    ${edge.source} --> ${edge.target}`);
  });

  return lines.join('\n');
}
