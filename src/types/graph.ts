export type FlowDirection = 'TB' | 'TD' | 'LR';

export type NodeShape = 'rect' | 'round' | 'stadium' | 'diamond' | 'subroutine';

export interface Position {
  x: number;
  y: number;
}

export interface GraphNode {
  id: string;
  label: string;
  shape: NodeShape;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface GraphDocument {
  direction: FlowDirection;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface UnsupportedLine {
  lineNumber: number;
  line: string;
  reason: string;
}

export interface ParseWarning {
  message: string;
  lines?: UnsupportedLine[];
}

export interface ParseMermaidResult {
  graph: GraphDocument;
  warnings: ParseWarning[];
  unsupportedLines: UnsupportedLine[];
  editable: boolean;
}
