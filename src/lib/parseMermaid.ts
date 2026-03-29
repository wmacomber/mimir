import { createEdge, createNode } from './graphUtils';
import type {
  FlowDirection,
  GraphDocument,
  GraphEdge,
  GraphNode,
  NodeShape,
  ParseMermaidResult,
  ParseWarning,
  UnsupportedLine,
} from '../types/graph';

const HEADER_REGEX = /^flowchart\s+(TB|TD|LR)$/i;
const EDGE_WITH_LABEL_REGEX = /^(.+?)\s*-->\|([^|]+)\|\s*(.+)$/;
const EDGE_REGEX = /^(.+?)\s*-->\s*(.+)$/;
const VALID_ID_REGEX = /^[A-Za-z][A-Za-z0-9_-]*$/;

interface ParsedNodeToken {
  id: string;
  label?: string;
  shape?: NodeShape;
}

function parseNodeToken(token: string): ParsedNodeToken | null {
  const value = token.trim();
  const patterns: Array<{ regex: RegExp; shape?: NodeShape }> = [
    { regex: /^([A-Za-z][A-Za-z0-9_-]*)\(\[([^\]]+)\]\)$/, shape: 'stadium' },
    { regex: /^([A-Za-z][A-Za-z0-9_-]*)\[\[([^\]]+)\]\]$/, shape: 'subroutine' },
    { regex: /^([A-Za-z][A-Za-z0-9_-]*)\{([^}]*)\}$/, shape: 'diamond' },
    { regex: /^([A-Za-z][A-Za-z0-9_-]*)\(([^()]*)\)$/, shape: 'round' },
    { regex: /^([A-Za-z][A-Za-z0-9_-]*)\[([^\]]*)\]$/, shape: 'rect' },
    { regex: /^([A-Za-z][A-Za-z0-9_-]*)$/ },
  ];

  for (const pattern of patterns) {
    const match = value.match(pattern.regex);
    if (!match) {
      continue;
    }

    return {
      id: match[1],
      label: match[2],
      shape: pattern.shape,
    };
  }

  return null;
}

function upsertNode(
  nodes: Map<string, GraphNode>,
  parsedNode: ParsedNodeToken,
): GraphNode {
  const existing = nodes.get(parsedNode.id);
  if (existing) {
    return {
      ...existing,
      label: parsedNode.label?.trim() || existing.label,
      shape: parsedNode.shape ?? existing.shape,
    };
  }

  const created = createNode(parsedNode.id, parsedNode.label, parsedNode.shape ?? 'rect');
  nodes.set(parsedNode.id, created);
  return created;
}

function normalizeNodes(nodes: Map<string, GraphNode>): GraphNode[] {
  return Array.from(nodes.values()).map((node) => ({
    ...node,
    label: node.label.trim() || node.id,
  }));
}

function buildWarnings(unsupportedLines: UnsupportedLine[]): ParseWarning[] {
  if (unsupportedLines.length === 0) {
    return [];
  }

  return [
    {
      message:
        'Only a constrained flowchart subset is visually editable. Unsupported lines were preserved in the text editor and the canvas is read-only.',
      lines: unsupportedLines,
    },
  ];
}

export function parseMermaid(text: string): ParseMermaidResult {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const unsupportedLines: UnsupportedLine[] = [];
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];

  let direction: FlowDirection = 'TD';
  let headerSeen = false;

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }

    if (!headerSeen) {
      const headerMatch = trimmed.match(HEADER_REGEX);
      if (headerMatch) {
        direction = headerMatch[1].toUpperCase() as FlowDirection;
        headerSeen = true;
        return;
      }

      unsupportedLines.push({
        lineNumber: index + 1,
        line,
        reason: 'The first non-empty line must be `flowchart TB`, `flowchart TD`, or `flowchart LR`.',
      });
      return;
    }

    if (trimmed.includes('%%')) {
      unsupportedLines.push({
        lineNumber: index + 1,
        line,
        reason: 'Comments are preserved in text mode but not part of the editable MVP subset.',
      });
      return;
    }

    if (trimmed.includes(';')) {
      unsupportedLines.push({
        lineNumber: index + 1,
        line,
        reason: 'Multiple statements on one line are not supported by the MVP parser.',
      });
      return;
    }

    const labeledEdgeMatch = trimmed.match(EDGE_WITH_LABEL_REGEX);
    const edgeMatch = trimmed.match(EDGE_REGEX);

    if (labeledEdgeMatch || edgeMatch) {
      const [, rawSource, rawLabel, rawTarget] = labeledEdgeMatch ?? [];
      const [, unlabeledSource, unlabeledTarget] = edgeMatch ?? [];
      const sourceToken = parseNodeToken(rawSource ?? unlabeledSource);
      const targetToken = parseNodeToken(rawTarget ?? unlabeledTarget);

      if (!sourceToken || !targetToken) {
        unsupportedLines.push({
          lineNumber: index + 1,
          line,
          reason: 'Only simple node references and `-->` edges are supported in the MVP subset.',
        });
        return;
      }

      const sourceNode = upsertNode(nodes, sourceToken);
      const targetNode = upsertNode(nodes, targetToken);
      nodes.set(sourceNode.id, sourceNode);
      nodes.set(targetNode.id, targetNode);

      edges.push(createEdge(sourceNode.id, targetNode.id, rawLabel, edges.length));
      return;
    }

    const standaloneNode = parseNodeToken(trimmed);
    if (standaloneNode) {
      if (!VALID_ID_REGEX.test(standaloneNode.id)) {
        unsupportedLines.push({
          lineNumber: index + 1,
          line,
          reason: 'Node ids must be alphanumeric and may include `_` or `-`.',
        });
        return;
      }

      const node = upsertNode(nodes, standaloneNode);
      nodes.set(node.id, node);
      return;
    }

    unsupportedLines.push({
      lineNumber: index + 1,
      line,
      reason: 'This line uses Mermaid syntax outside the supported MVP flowchart subset.',
    });
  });

  if (!headerSeen) {
    unsupportedLines.unshift({
      lineNumber: 1,
      line: lines[0] ?? '',
      reason: 'A supported flowchart header is required.',
    });
  }

  const graph: GraphDocument = {
    direction,
    nodes: normalizeNodes(nodes),
    edges,
  };

  return {
    graph,
    warnings: buildWarnings(unsupportedLines),
    unsupportedLines,
    editable: unsupportedLines.length === 0,
  };
}
