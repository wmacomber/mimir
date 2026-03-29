import { Alert, Space, Typography } from 'antd';
import type { ParseWarning } from '../types/graph';

interface WarningBannerProps {
  warnings: ParseWarning[];
  visualEditable: boolean;
}

export function WarningBanner({ warnings, visualEditable }: WarningBannerProps) {
  if (warnings.length === 0) {
    return null;
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={12}>
      {warnings.map((warning, index) => (
        <Alert
          key={`${warning.message}-${index}`}
          type={visualEditable ? 'warning' : 'error'}
          showIcon
          message={warning.message}
          description={
            warning.lines && warning.lines.length > 0 ? (
              <Space direction="vertical" size={6}>
                <Typography.Text strong>
                  Visual editing is read-only until the unsupported lines are removed.
                </Typography.Text>
                {warning.lines.slice(0, 5).map((line) => (
                  <Typography.Text key={`${line.lineNumber}-${line.reason}`} className="warning-line">
                    Line {line.lineNumber}: {line.reason}
                  </Typography.Text>
                ))}
                {warning.lines.length > 5 ? (
                  <Typography.Text className="warning-line">
                    {warning.lines.length - 5} more unsupported line(s) not shown.
                  </Typography.Text>
                ) : null}
              </Space>
            ) : undefined
          }
        />
      ))}
    </Space>
  );
}
