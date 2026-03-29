import { Alert, Card, Empty, Spin } from 'antd';
import mermaid from 'mermaid';
import { useEffect, useId, useState } from 'react';
import type { ThemeMode } from '../lib/layout';

mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'loose',
});

interface MermaidPreviewProps {
  source: string;
  themeMode: ThemeMode;
}

export function MermaidPreview({ source, themeMode }: MermaidPreviewProps) {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const instanceId = useId().replace(/:/g, '-');

  useEffect(() => {
    let active = true;

    async function renderDiagram() {
      if (!source.trim()) {
        setSvg('');
        setError(null);
        return;
      }

      setLoading(true);
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'loose',
          theme: themeMode === 'dark' ? 'dark' : 'neutral',
        });
        const { svg } = await mermaid.render(`mimir-${instanceId}`, source);
        if (!active) {
          return;
        }
        setSvg(svg);
        setError(null);
      } catch (err) {
        if (!active) {
          return;
        }
        setSvg('');
        setError(err instanceof Error ? err.message : 'Mermaid render failed.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void renderDiagram();

    return () => {
      active = false;
    };
  }, [instanceId, source, themeMode]);

  return (
    <Card title="Mermaid Preview" className="panel-card preview-card">
      {loading ? <Spin /> : null}
      {!loading && error ? <Alert type="error" showIcon message="Preview failed" description={error} /> : null}
      {!loading && !error && !svg ? <Empty description="Nothing to preview yet." /> : null}
      {!loading && !error && svg ? (
        <div
          className={`mermaid-preview mermaid-preview-${themeMode}`}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : null}
    </Card>
  );
}
