import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  App as AntApp,
  Button,
  Col,
  ConfigProvider,
  Layout,
  message,
  Row,
  Segmented,
  Space,
  Tabs,
  Typography,
  theme as antTheme,
} from 'antd';
import type { Connection } from '@xyflow/react';
import { DiagramCanvas } from './components/DiagramCanvas';
import { MermaidPreview } from './components/MermaidPreview';
import { TextEditorPane } from './components/TextEditorPane';
import { WarningBanner } from './components/WarningBanner';
import { generateMermaid } from './lib/generateMermaid';
import {
  buildReadableLayout,
  type LayoutMetadata,
  getStructureFingerprint,
  type LayoutMode,
  normalizeFreeformPositions,
  type ThemeMode,
} from './lib/layout';
import { parseMermaid } from './lib/parseMermaid';
import { SAMPLE_MERMAID } from './lib/samples';
import { validateGraphDocument } from './lib/validation';
import type { FlowDirection, GraphDocument, GraphEdge, GraphNode, NodeShape } from './types/graph';

const STORAGE_KEY = 'mimir-state-v3';
const LEGACY_STORAGE_KEYS = ['mimir-state-v2', 'mimir-state-v1'];

interface PersistedState {
  sourceText: string;
  themeMode: ThemeMode;
  layoutMode: LayoutMode;
  structureFingerprint: string;
  layout: LayoutMetadata;
}

function loadPersistedState(): PersistedState | null {
  try {
    const candidates = [STORAGE_KEY, ...LEGACY_STORAGE_KEYS];
    for (const key of candidates) {
      const raw = window.localStorage.getItem(key);
      if (!raw) {
        continue;
      }
      return JSON.parse(raw) as PersistedState;
    }
    return null;
  } catch {
    return null;
  }
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function ensureUniqueNodeId(baseId: string, nodes: GraphNode[]): string {
  const existing = new Set(nodes.map((node) => node.id));
  if (!existing.has(baseId)) {
    return baseId;
  }

  let index = 2;
  while (existing.has(`${baseId}${index}`)) {
    index += 1;
  }

  return `${baseId}${index}`;
}

function syncFromText(text: string) {
  const parseResult = parseMermaid(text);
  const validationWarnings = validateGraphDocument(parseResult.graph);

  return {
    graph: parseResult.graph,
    editable: parseResult.editable,
    warnings: [...parseResult.warnings, ...validationWarnings],
  };
}

export default function App() {
  const persisted = useMemo(loadPersistedState, []);
  const initialText = persisted?.sourceText ?? SAMPLE_MERMAID;
  const initialThemeMode = persisted?.themeMode ?? 'dark';
  const initialLayoutMode = persisted?.layoutMode ?? 'readable';
  const initialSync = useMemo(() => syncFromText(initialText), [initialText]);
  const initialStructureFingerprint = useMemo(
    () => getStructureFingerprint(initialSync.graph),
    [initialSync.graph],
  );
  const initialReadableLayout = useMemo(
    () => buildReadableLayout(initialSync.graph),
    [initialSync.graph],
  );
  const initialPersistedPositions = useMemo(() => {
    const positions = persisted?.layout?.freeformPositions ?? {};
    if (persisted?.structureFingerprint === initialStructureFingerprint) {
      return positions;
    }

    // Structure changed; keep positions only for surviving ids and let readable layout place anything new.
    const survivingIds = new Set(initialSync.graph.nodes.map((node) => node.id));
    return Object.fromEntries(
      Object.entries(positions).filter(([nodeId]) => survivingIds.has(nodeId)),
    );
  }, [initialStructureFingerprint, initialSync.graph.nodes, persisted?.layout?.freeformPositions, persisted?.structureFingerprint]);
  const initialFreeformPositions = useMemo(
    () =>
      normalizeFreeformPositions(
        initialSync.graph,
        initialPersistedPositions,
        initialReadableLayout,
      ),
    [
      initialPersistedPositions,
      initialReadableLayout,
      initialSync.graph,
    ],
  );

  const [messageApi, messageContextHolder] = message.useMessage();
  const [sourceText, setSourceText] = useState(initialText);
  const [graph, setGraph] = useState<GraphDocument>(initialSync.graph);
  const [warnings, setWarnings] = useState(initialSync.warnings);
  const [visualEditable, setVisualEditable] = useState(initialSync.editable);
  const [themeMode, setThemeMode] = useState<ThemeMode>(initialThemeMode);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(initialLayoutMode);
  const [layout, setLayout] = useState<LayoutMetadata>({
    freeformPositions: initialFreeformPositions,
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const readableLayout = useMemo(
    () => buildReadableLayout(graph),
    [graph],
  );
  const structureFingerprint = useMemo(() => getStructureFingerprint(graph), [graph]);
  const freeformPositions = useMemo(
    () => normalizeFreeformPositions(graph, layout.freeformPositions, readableLayout),
    [graph, layout.freeformPositions, readableLayout],
  );
  const displayPositions = layoutMode === 'readable' ? readableLayout : freeformPositions;
  const statusItems = useMemo(
    () => [
      { tone: 'neutral' as const, label: `Mode: ${layoutMode === 'readable' ? 'Readable' : 'Freeform'}` },
      { tone: 'neutral' as const, label: `Direction: ${graph.direction}` },
      {
        tone: visualEditable ? ('neutral' as const) : ('warning' as const),
        label: visualEditable ? 'Subset: Supported' : 'Subset: Read-only',
      },
      { tone: 'neutral' as const, label: 'Layout saved locally' },
    ],
    [graph.direction, layoutMode, visualEditable],
  );

  useEffect(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
        JSON.stringify({
          sourceText,
          themeMode,
          layoutMode,
          structureFingerprint,
          layout: {
            freeformPositions,
          },
        } satisfies PersistedState),
    );
  }, [freeformPositions, layoutMode, sourceText, structureFingerprint, themeMode]);

  function applyTextChange(nextText: string) {
    const nextState = syncFromText(nextText);
    const nextReadableLayout = buildReadableLayout(nextState.graph);

    setSourceText(nextText);
    setGraph(nextState.graph);
    setWarnings(nextState.warnings);
    setVisualEditable(nextState.editable);
    setLayout((current) => ({
      freeformPositions: normalizeFreeformPositions(
        nextState.graph,
        current.freeformPositions,
        nextReadableLayout,
      ),
    }));
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }

  function applyGraphChange(nextGraph: GraphDocument) {
    const nextWarnings = validateGraphDocument(nextGraph);
    const nextReadableLayout = buildReadableLayout(nextGraph);

    setGraph(nextGraph);
    setWarnings(nextWarnings);
    setVisualEditable(true);
    setSourceText(generateMermaid(nextGraph));
    setLayout((current) => ({
      freeformPositions: normalizeFreeformPositions(
        nextGraph,
        current.freeformPositions,
        nextReadableLayout,
      ),
    }));
  }

  function updateEdges(nextEdges: GraphEdge[]) {
    applyGraphChange({
      ...graph,
      edges: nextEdges,
    });
  }

  function handleAddNode() {
    const nextId = ensureUniqueNodeId('node', graph.nodes);
    applyGraphChange({
      ...graph,
      nodes: [
        ...graph.nodes,
        {
          id: nextId,
          label: nextId,
          shape: 'rect' as NodeShape,
        },
      ],
    });
    setSelectedNodeId(nextId);
    setSelectedEdgeId(null);
  }

  function handleRenameNode(nodeId: string, label: string) {
    applyGraphChange({
      ...graph,
      nodes: graph.nodes.map((node) => (node.id === nodeId ? { ...node, label } : node)),
    });
  }

  function handleChangeNodeShape(nodeId: string, shape: NodeShape) {
    applyGraphChange({
      ...graph,
      nodes: graph.nodes.map((node) => (node.id === nodeId ? { ...node, shape } : node)),
    });
  }

  function handleDeleteNode(nodeId: string) {
    applyGraphChange({
      ...graph,
      nodes: graph.nodes.filter((node) => node.id !== nodeId),
      edges: graph.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
    });
    setSelectedNodeId(null);
  }

  function handleConnect(connection: Connection) {
    if (!visualEditable || !connection.source || !connection.target) {
      return;
    }

    updateEdges([
      ...graph.edges,
      {
        id: `edge-${connection.source}-${connection.target}-${graph.edges.length}`,
        source: connection.source,
        target: connection.target,
      },
    ]);
  }

  function handleRenameEdge(edgeId: string, label: string) {
    updateEdges(graph.edges.map((edge) => (edge.id === edgeId ? { ...edge, label } : edge)));
  }

  function handleDeleteEdge(edgeId: string) {
    updateEdges(graph.edges.filter((edge) => edge.id !== edgeId));
    setSelectedEdgeId(null);
  }

  function handleDirectionChange(direction: FlowDirection) {
    applyGraphChange({
      ...graph,
      direction,
    });
  }

  function handleMoveNode(nodeId: string, position: { x: number; y: number }) {
    setLayout((current) => ({
      freeformPositions: {
        ...current.freeformPositions,
        [nodeId]: position,
      },
    }));
  }

  function handleLayoutModeChange(nextMode: LayoutMode) {
    if (nextMode === layoutMode) {
      return;
    }

    if (nextMode === 'freeform') {
      setLayout({
        freeformPositions: normalizeFreeformPositions(graph, displayPositions, readableLayout),
      });
    }

    setLayoutMode(nextMode);
  }

  function handleAutoLayout() {
    setLayout({
      freeformPositions: readableLayout,
    });
  }

  function handleResetLayout() {
    setLayout({
      freeformPositions: readableLayout,
    });
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(sourceText);
    messageApi.success('Mermaid copied to clipboard.');
  }

  function handleExport() {
    downloadTextFile('mimir-diagram.mmd', sourceText);
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    applyTextChange(text);
    event.target.value = '';
  }

  function handleResetSample() {
    applyTextChange(SAMPLE_MERMAID);
  }

  return (
    <ConfigProvider
      theme={{
        algorithm:
          themeMode === 'dark' ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: {
          colorPrimary: '#6bc1ff',
          borderRadius: 14,
          colorBgBase: themeMode === 'dark' ? '#0b0e12' : '#f4f7fb',
          colorTextBase: themeMode === 'dark' ? '#e6edf3' : '#0f172a',
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif',
        },
      }}
    >
      <AntApp>
        <div data-theme={themeMode}>
          {messageContextHolder}
          <Layout className="app-shell">
            <Layout.Header className="app-header">
              <div className="app-brand">
                <div className="app-logo" />
                <div className="app-title-group">
                  <Typography.Title level={4} style={{ margin: 0, color: '#e6edf3' }}>
                    Mimir
                  </Typography.Title>
                  <Typography.Text className="header-copy">
                    Mermaid editor for people who need to read the graph before they tweak it.
                  </Typography.Text>
                </div>
              </div>
              <Space wrap size="small">
                <Segmented<ThemeMode>
                  size="small"
                  options={[
                    { label: 'Dark', value: 'dark' },
                    { label: 'Light', value: 'light' },
                  ]}
                  value={themeMode}
                  onChange={(value) => setThemeMode(value)}
                />
                <Button size="small" onClick={handleResetSample}>Reset sample</Button>
              </Space>
            </Layout.Header>
            <Layout.Content className="app-content">
              <WarningBanner warnings={warnings} visualEditable={visualEditable} />

              <Row gutter={[16, 16]} className="workspace-row">
                <Col xs={24} xl={10}>
                  <TextEditorPane
                    value={sourceText}
                    direction={graph.direction}
                    directionEditable={visualEditable}
                    onDirectionChange={handleDirectionChange}
                    onChange={applyTextChange}
                    onCopy={() => void handleCopy()}
                    onExport={handleExport}
                    onImport={handleImportClick}
                    onResetSample={handleResetSample}
                  />
                </Col>
                <Col xs={24} xl={14}>
                  <Tabs
                    size="small"
                    className="workspace-tabs"
                    items={[
                      {
                        key: 'canvas',
                        label: 'Canvas',
                        children: (
                          <DiagramCanvas
                            graph={graph}
                            positions={displayPositions}
                            editable={visualEditable}
                            themeMode={themeMode}
                            layoutMode={layoutMode}
                            statusItems={statusItems}
                            selectedNodeId={selectedNodeId}
                            selectedEdgeId={selectedEdgeId}
                            onSelectNode={setSelectedNodeId}
                            onSelectEdge={setSelectedEdgeId}
                            onMoveNode={handleMoveNode}
                            onLayoutModeChange={handleLayoutModeChange}
                            onAutoLayout={handleAutoLayout}
                            onResetLayout={handleResetLayout}
                            onAddNode={handleAddNode}
                            onRenameNode={handleRenameNode}
                            onChangeNodeShape={handleChangeNodeShape}
                            onDeleteNode={handleDeleteNode}
                            onConnect={handleConnect}
                            onRenameEdge={handleRenameEdge}
                            onDeleteEdge={handleDeleteEdge}
                          />
                        ),
                      },
                      {
                        key: 'preview',
                        label: 'Mermaid Preview',
                        children: <MermaidPreview source={sourceText} themeMode={themeMode} />,
                      },
                    ]}
                  />
                </Col>
              </Row>
            </Layout.Content>
          </Layout>
          <input
            ref={fileInputRef}
            hidden
            type="file"
            accept=".mmd,.txt,.mermaid"
            onChange={(event) => void handleImportFile(event)}
          />
        </div>
      </AntApp>
    </ConfigProvider>
  );
}
