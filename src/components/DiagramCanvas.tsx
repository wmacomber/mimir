import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  type Connection,
  type Edge,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  type OnInit,
  type ReactFlowInstance,
  ReactFlow,
  ReactFlowProvider,
  Position as FlowPosition,
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Button, Card, Form, Input, Segmented, Select, Space, Tag, Tooltip, Typography } from 'antd';
import type { LayoutMode, ThemeMode } from '../lib/layout';
import type { GraphDocument, NodeShape, Position } from '../types/graph';

type DiagramFlowNode = Node<
  {
    label: string;
    fullLabel: string;
    shape: NodeShape;
    direction: GraphDocument['direction'];
  },
  'graphNode'
>;

interface DiagramCanvasProps {
  graph: GraphDocument;
  positions: Record<string, Position>;
  editable: boolean;
  themeMode: ThemeMode;
  layoutMode: LayoutMode;
  statusItems: Array<{ tone: 'neutral' | 'warning'; label: string }>;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onSelectEdge: (edgeId: string | null) => void;
  onMoveNode: (nodeId: string, position: XYPosition) => void;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onAutoLayout: () => void;
  onResetLayout: () => void;
  onAddNode: () => void;
  onRenameNode: (nodeId: string, label: string) => void;
  onChangeNodeShape: (nodeId: string, shape: NodeShape) => void;
  onDeleteNode: (nodeId: string) => void;
  onConnect: (connection: Connection) => void;
  onRenameEdge: (edgeId: string, label: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

const SHAPE_OPTIONS: Array<{ label: string; value: NodeShape }> = [
  { label: 'Rectangle', value: 'rect' },
  { label: 'Round', value: 'round' },
  { label: 'Stadium', value: 'stadium' },
  { label: 'Diamond', value: 'diamond' },
  { label: 'Subroutine', value: 'subroutine' },
];

function graphDirectionPositions(direction: GraphDocument['direction']) {
  if (direction === 'LR') {
    return {
      source: FlowPosition.Right,
      target: FlowPosition.Left,
    };
  }

  return {
    source: FlowPosition.Bottom,
    target: FlowPosition.Top,
  };
}

function GraphNodeCard({ data, sourcePosition, targetPosition }: NodeProps<DiagramFlowNode>) {
  const isDiamond = data.shape === 'diamond';

  return (
    <div className={`graph-node-frame ${isDiamond ? 'graph-node-frame-diamond' : ''}`} title={data.fullLabel}>
      {isDiamond ? (
        <>
          <Handle
            id="diamond-in"
            className="graph-handle graph-handle-diamond graph-handle-diamond-in"
            type="target"
            position={targetPosition ?? FlowPosition.Top}
          />
          <Handle
            id="diamond-out-primary"
            className="graph-handle graph-handle-diamond graph-handle-diamond-out-primary"
            type="source"
            position={sourcePosition ?? FlowPosition.Bottom}
          />
          <Handle
            id="diamond-out-secondary-a"
            className="graph-handle graph-handle-diamond graph-handle-diamond-out-secondary-a"
            type="source"
            position={sourcePosition === FlowPosition.Right ? FlowPosition.Top : FlowPosition.Left}
          />
          <Handle
            id="diamond-out-secondary-b"
            className="graph-handle graph-handle-diamond graph-handle-diamond-out-secondary-b"
            type="source"
            position={sourcePosition === FlowPosition.Right ? FlowPosition.Bottom : FlowPosition.Right}
          />
          <div className="graph-node graph-node-diamond">
            <span className="graph-node-label">{data.label}</span>
          </div>
        </>
      ) : (
        <div className={`graph-node graph-node-${data.shape}`}>
          <Handle className="graph-handle" type="target" position={targetPosition ?? FlowPosition.Top} />
          <span className="graph-node-label">{data.label}</span>
          <Handle className="graph-handle" type="source" position={sourcePosition ?? FlowPosition.Bottom} />
        </div>
      )}
    </div>
  );
}

const nodeTypes = {
  graphNode: GraphNodeCard,
};

function toFlowNodes(
  graph: GraphDocument,
  positions: Record<string, Position>,
  selectedNodeId: string | null,
): DiagramFlowNode[] {
  const handlePositions = graphDirectionPositions(graph.direction);

  return graph.nodes.map((node, index) => ({
    id: node.id,
    type: 'graphNode',
    selected: node.id === selectedNodeId,
    position: positions[node.id] ?? { x: 80 + index * 180, y: 80 },
    sourcePosition: handlePositions.source,
    targetPosition: handlePositions.target,
    data: {
      label: node.label,
      fullLabel: node.label,
      shape: node.shape,
      direction: graph.direction,
    },
  }));
}

function toFlowEdges(
  graph: GraphDocument,
  selectedEdgeId: string | null,
  themeMode: ThemeMode,
): Edge[] {
  const nodeMap = new Map(graph.nodes.map((node) => [node.id, node]));
  const outgoingEdgeCounts = new Map<string, number>();

  return graph.edges.map((edge) => {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);

    let sourceHandle: string | undefined;
    let targetHandle: string | undefined;

    if (sourceNode?.shape === 'diamond') {
      const currentIndex = outgoingEdgeCounts.get(edge.source) ?? 0;
      const orderedHandles =
        graph.direction === 'LR'
          ? [
              'diamond-out-primary',
              'diamond-out-secondary-a',
              'diamond-out-secondary-b',
            ]
          : [
              'diamond-out-primary',
              'diamond-out-secondary-a',
              'diamond-out-secondary-b',
            ];
      sourceHandle = orderedHandles[Math.min(currentIndex, orderedHandles.length - 1)];
      outgoingEdgeCounts.set(edge.source, currentIndex + 1);
    }

    if (targetNode?.shape === 'diamond') {
      targetHandle = 'diamond-in';
    }

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle,
      targetHandle,
      label: edge.label,
      selected: edge.id === selectedEdgeId,
      type: 'smoothstep',
      pathOptions: {
        borderRadius: 20,
        offset: 30,
      },
      interactionWidth: 40,
      style: {
        stroke: themeMode === 'dark' ? '#7dd3fc' : '#0f766e',
        strokeOpacity: edge.id === selectedEdgeId ? 1 : 0.58,
        strokeWidth: edge.id === selectedEdgeId ? 2.8 : 2,
      },
      labelStyle: {
        fill: themeMode === 'dark' ? '#e2e8f0' : '#0f172a',
        fontWeight: 600,
        fontSize: 12,
      },
      labelBgPadding: [10, 5],
      labelBgBorderRadius: 999,
      labelBgStyle: {
        fill: themeMode === 'dark' ? '#111b27' : '#f8fafc',
        fillOpacity: 0.95,
        stroke: themeMode === 'dark' ? '#334155' : '#cbd5e1',
        strokeWidth: 1,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 20,
        height: 20,
        color: themeMode === 'dark' ? '#7dd3fc' : '#0f766e',
      },
    };
  });
}

export function DiagramCanvas(props: DiagramCanvasProps) {
  const [inspectorCollapsed, setInspectorCollapsed] = useState(true);
  const [reactFlow, setReactFlow] = useState<ReactFlowInstance | null>(null);
  const [liveNodes, setLiveNodes] = useState<DiagramFlowNode[]>(() =>
    toFlowNodes(props.graph, props.positions, props.selectedNodeId),
  );
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{ nodeId: string; position: XYPosition } | null>(null);

  const selectedNode = props.graph.nodes.find((node) => node.id === props.selectedNodeId) ?? null;
  const selectedEdge = props.graph.edges.find((edge) => edge.id === props.selectedEdgeId) ?? null;

  useEffect(() => {
    setInspectorCollapsed(!(selectedNode || selectedEdge));
  }, [selectedEdge, selectedNode]);

  useEffect(() => {
    if (draggingNodeId) {
      return;
    }

    setLiveNodes(toFlowNodes(props.graph, props.positions, props.selectedNodeId));
  }, [draggingNodeId, props.graph, props.positions, props.selectedNodeId]);

  useEffect(() => {
    return () => {
      if (dragFrameRef.current !== null) {
        window.cancelAnimationFrame(dragFrameRef.current);
      }
    };
  }, []);

  const flowEdges = useMemo(
    () => toFlowEdges(props.graph, props.selectedEdgeId, props.themeMode),
    [props.graph, props.selectedEdgeId, props.themeMode],
  );

  useEffect(() => {
    if (!reactFlow) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void reactFlow.fitView({ padding: 0.18, duration: 450 });
    }, 50);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [
    props.graph.direction,
    props.graph.edges.length,
    props.graph.nodes.length,
    props.layoutMode,
    reactFlow,
  ]);

  const onInit: OnInit = (instance) => {
    setReactFlow(instance);
    void instance.fitView({ padding: 0.18, duration: 0 });
  };

  const layoutModeOptions = useMemo(
    () => [
      {
        label: (
          <Tooltip title="Readable layout keeps the flow organized automatically after structural edits.">
            <span>Readable Layout</span>
          </Tooltip>
        ),
        value: 'readable' as const,
      },
      {
        label: (
          <Tooltip title="Freeform layout lets you drag nodes manually while Mermaid structure stays unchanged.">
            <span>Freeform Layout</span>
          </Tooltip>
        ),
        value: 'freeform' as const,
      },
    ],
    [],
  );

  return (
    <Card className="panel-card canvas-card">
      <div className="canvas-shell">
        <div className="canvas-toolbar">
          <Space wrap>
            <Segmented<LayoutMode>
              size="small"
              options={layoutModeOptions}
              value={props.layoutMode}
              onChange={(value) => props.onLayoutModeChange(value)}
            />
          </Space>
          <Space wrap>
            <Button size="small" onClick={props.onAutoLayout}>Auto-layout</Button>
            <Button size="small" onClick={props.onResetLayout}>Reset layout</Button>
            <Button size="small" onClick={() => void reactFlow?.fitView({ padding: 0.18, duration: 300 })}>
              Fit to screen
            </Button>
            <Button size="small" type="primary" disabled={!props.editable} onClick={props.onAddNode}>
              Add node
            </Button>
            <Button size="small" onClick={() => setInspectorCollapsed((value) => !value)}>
              {inspectorCollapsed ? 'Show inspector' : 'Hide inspector'}
            </Button>
          </Space>
        </div>
        <div className="canvas-statusbar">
          {props.statusItems.map((item) => (
            <Tag
              key={`${item.tone}-${item.label}`}
              className={`status-chip status-chip-${item.tone}`}
              bordered={false}
            >
              {item.label}
            </Tag>
          ))}
        </div>

        <div className={`canvas-workspace ${inspectorCollapsed ? 'inspector-collapsed' : ''}`}>
          <div className="canvas-surface">
            <ReactFlowProvider>
              <ReactFlow
                fitView
                proOptions={{ hideAttribution: true }}
                minZoom={0.25}
                maxZoom={1.6}
                nodes={liveNodes}
                edges={flowEdges}
                nodeTypes={nodeTypes}
                nodesConnectable={props.editable}
                nodesDraggable={props.editable && props.layoutMode === 'freeform'}
                onInit={onInit}
                onNodeDragStop={(_, draggedNode) => {
                  if (!props.editable || props.layoutMode !== 'freeform') {
                    return;
                  }

                  if (dragFrameRef.current !== null) {
                    window.cancelAnimationFrame(dragFrameRef.current);
                    dragFrameRef.current = null;
                  }
                  pendingDragRef.current = null;
                  setDraggingNodeId(null);
                  setLiveNodes((current) =>
                    current.map((node) =>
                      node.id === draggedNode.id
                        ? { ...node, position: draggedNode.position }
                        : node,
                    ),
                  );
                  props.onMoveNode(draggedNode.id, draggedNode.position);
                }}
                onNodeDragStart={(_, draggedNode) => {
                  if (!props.editable || props.layoutMode !== 'freeform') {
                    return;
                  }

                  setDraggingNodeId(draggedNode.id);
                }}
                onNodeDrag={(_, draggedNode) => {
                  if (!props.editable || props.layoutMode !== 'freeform') {
                    return;
                  }

                  pendingDragRef.current = {
                    nodeId: draggedNode.id,
                    position: draggedNode.position,
                  };

                  if (dragFrameRef.current !== null) {
                    return;
                  }

                  dragFrameRef.current = window.requestAnimationFrame(() => {
                    const pending = pendingDragRef.current;
                    dragFrameRef.current = null;
                    if (!pending) {
                      return;
                    }

                    setLiveNodes((current) =>
                      current.map((node) =>
                        node.id === pending.nodeId
                          ? { ...node, position: pending.position }
                          : node,
                      ),
                    );
                  });
                }}
                onNodeClick={(_, node) => {
                  props.onSelectEdge(null);
                  props.onSelectNode(node.id);
                }}
                onEdgeClick={(_, edge) => {
                  props.onSelectNode(null);
                  props.onSelectEdge(edge.id);
                }}
                onPaneClick={() => {
                  props.onSelectNode(null);
                  props.onSelectEdge(null);
                }}
                onConnect={(connection) => props.onConnect(connection)}
                defaultEdgeOptions={{
                  type: 'smoothstep',
                  markerEnd: {
                    type: MarkerType.ArrowClosed,
                    width: 20,
                    height: 20,
                  },
                }}
              >
                <Background gap={22} size={1.1} color={props.themeMode === 'dark' ? '#243447' : '#dbe4ef'} />
              </ReactFlow>
            </ReactFlowProvider>
          </div>

          <aside className="canvas-inspector">
            <Card size="small" title="Inspector" className="inspector-card">
              {!selectedNode && !selectedEdge ? (
                <Typography.Paragraph className="muted">
                  Select a node or edge to inspect details, adjust labels, or remove it from the structure. In freeform mode you can drag nodes without changing Mermaid text.
                </Typography.Paragraph>
              ) : null}

              {selectedNode ? (
                <Form layout="vertical">
                  <Form.Item label="Node id">
                    <Input value={selectedNode.id} disabled />
                  </Form.Item>
                  <Form.Item label="Full label">
                    <Input
                      value={selectedNode.label}
                      disabled={!props.editable}
                      onChange={(event) => props.onRenameNode(selectedNode.id, event.target.value)}
                    />
                  </Form.Item>
                  <Form.Item label="Shape">
                    <Select<NodeShape>
                      disabled={!props.editable}
                      options={SHAPE_OPTIONS}
                      value={selectedNode.shape}
                      onChange={(shape) => props.onChangeNodeShape(selectedNode.id, shape)}
                    />
                  </Form.Item>
                  <Button danger disabled={!props.editable} onClick={() => props.onDeleteNode(selectedNode.id)}>
                    Delete node
                  </Button>
                </Form>
              ) : null}

              {selectedEdge ? (
                <Form layout="vertical">
                  <Form.Item label="Connection">
                    <Input value={`${selectedEdge.source} -> ${selectedEdge.target}`} disabled />
                  </Form.Item>
                  <Form.Item label="Edge label">
                    <Input
                      value={selectedEdge.label ?? ''}
                      disabled={!props.editable}
                      onChange={(event) => props.onRenameEdge(selectedEdge.id, event.target.value)}
                    />
                  </Form.Item>
                  <Button danger disabled={!props.editable} onClick={() => props.onDeleteEdge(selectedEdge.id)}>
                    Delete edge
                  </Button>
                </Form>
              ) : null}
            </Card>
          </aside>
        </div>
      </div>
    </Card>
  );
}
