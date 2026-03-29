import { Button, Card, Input, Segmented, Space, Typography } from 'antd';
import type { FlowDirection } from '../types/graph';

interface TextEditorPaneProps {
  value: string;
  onChange: (next: string) => void;
  onCopy: () => void;
  onExport: () => void;
  onImport: () => void;
  onResetSample: () => void;
  direction: FlowDirection;
  directionEditable: boolean;
  onDirectionChange: (next: FlowDirection) => void;
}

export function TextEditorPane({
  value,
  onChange,
  onCopy,
  onExport,
  onImport,
  onResetSample,
  direction,
  directionEditable,
  onDirectionChange,
}: TextEditorPaneProps) {
  return (
    <Card
      title="Mermaid Source"
      extra={
        <Space wrap>
          <Segmented<FlowDirection>
            disabled={!directionEditable}
            size="small"
            options={[
              { label: 'TB', value: 'TB' },
              { label: 'TD', value: 'TD' },
              { label: 'LR', value: 'LR' },
            ]}
            value={direction}
            onChange={(value) => onDirectionChange(value)}
          />
          <Button size="small" onClick={onImport}>
            Import
          </Button>
          <Button size="small" onClick={onResetSample}>
            Sample
          </Button>
          <Button size="small" onClick={onCopy}>
            Copy
          </Button>
          <Button size="small" onClick={onExport}>
            Export
          </Button>
        </Space>
      }
      className="panel-card source-card"
    >
      <div className="source-card-body">
        <Typography.Paragraph className="muted compact-copy">
          Edit Mermaid directly. Supported flowcharts stay synchronized with the canvas. Unsupported syntax remains preserved here and disables visual edits.
        </Typography.Paragraph>
        <div className="editor-textarea-shell">
          <Input.TextArea
            className="editor-textarea"
            spellCheck={false}
            style={{
              fontFamily:
                '"Source Code Pro", ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
            }}
            autoSize={false}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </div>
    </Card>
  );
}
