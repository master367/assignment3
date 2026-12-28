import React from 'react';
import type { ListChildComponentProps } from 'react-window';
import { ArrowUpRight, Eye, Flag, Lock } from 'lucide-react';
import {
  Badge,
  BadgeTone,
  incrementRowRenderCount,
  InferenceLogRecord,
  InferenceLogStatus,
} from '@/shared';
import { formatLogTimestamp } from '../utils/formatters';

export interface InferenceLogListData {
  records: InferenceLogRecord[];
  canFlag: boolean;
  onToggleFlag: (recordId: string) => void;
  onInspectLog: (recordId: string) => void;
  onInspectNode: (nodeId: string) => void;
}

const STATUS_TONE: Record<InferenceLogStatus, BadgeTone> = {
  nominal: 'success',
  warning: 'warning',
  critical: 'danger',
};

const InferenceLogRowInner: React.FC<ListChildComponentProps<InferenceLogListData>> = ({
  index,
  style,
  data,
}) => {
  const row = data.records[index];
  if (!row) return null;

  incrementRowRenderCount();

  const scorePct = Math.round(row.drowsinessScore * 100);
  const riskColor =
    row.status === 'critical'
      ? 'var(--signal-vermilion)'
      : row.status === 'warning'
        ? 'var(--signal-amber)'
        : 'var(--signal-emerald)';

  return (
    <div
      style={style}
      role="row"
      data-testid="log-row"
      className={`virtual-logs-row ${row.flagged ? 'flagged-row' : ''}`}
    >
      <div className="virtual-cell" role="cell">
        <div className="mono">
          <strong>{row.id}</strong>
          {row.isMicrosleep && <span className="microsleep-chip">µSleep</span>}
        </div>
        <div className="mono-dim">{formatLogTimestamp(row.timestamp)}</div>
      </div>

      <div className="virtual-cell" role="cell">
        <div className="log-device-name">{row.nodeName}</div>
        <div className="mono-dim">{row.subjectName}</div>
      </div>

      <div className="virtual-cell" role="cell">
        <Badge tone="info">{row.modelId}</Badge>
      </div>

      <div className="virtual-cell mono tabular" role="cell">
        {row.ear.toFixed(3)}
      </div>

      <div className="virtual-cell mono tabular" role="cell">
        {row.perclos.toFixed(1)}%
      </div>

      <div className="virtual-cell" role="cell">
        <div className="risk-score-cell">
          <span className="mono tabular">{row.drowsinessScore.toFixed(3)}</span>
          <div className="risk-bar-track">
            <div
              className="risk-bar-fill"
              style={{ width: `${scorePct}%`, backgroundColor: riskColor }}
            />
          </div>
        </div>
      </div>

      <div className="virtual-cell mono tabular" role="cell">
        {row.inferenceLatencyMs.toFixed(2)} ms
      </div>

      <div className="virtual-cell" role="cell">
        <Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge>
      </div>

      <div className="virtual-cell row-gap-sm" role="cell">
        {data.canFlag ? (
          <button
            data-testid="flag-btn"
            type="button"
            className={`btn btn-sm ${row.flagged ? 'btn-warning' : 'btn-ghost'}`}
            onClick={() => data.onToggleFlag(row.id)}
            title={row.flagged ? 'Unflag record' : 'Flag for review'}
          >
            <Flag size={12} />
            {row.flagged ? 'Flagged' : 'Flag'}
          </button>
        ) : (
          <span
            className={`readonly-flag-chip ${row.flagged ? 'is-flagged' : ''}`}
            title="Flagging requires Manager or Administrator role"
          >
            {row.flagged ? <Flag size={11} /> : <Lock size={11} />}
            {row.flagged ? 'Flagged' : 'View'}
          </span>
        )}
        <button
          data-testid="inspect-log-btn"
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => data.onInspectLog(row.id)}
          title="Open log detail route"
        >
          <Eye size={13} />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => data.onInspectNode(row.nodeId)}
          title="Inspect device"
        >
          <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
};

function areRowPropsEqual(
  prev: Readonly<ListChildComponentProps<InferenceLogListData>>,
  next: Readonly<ListChildComponentProps<InferenceLogListData>>
): boolean {
  return (
    prev.data.records[prev.index] === next.data.records[next.index] &&
    prev.data.canFlag === next.data.canFlag &&
    prev.data.onToggleFlag === next.data.onToggleFlag &&
    prev.data.onInspectLog === next.data.onInspectLog &&
    prev.data.onInspectNode === next.data.onInspectNode &&
    prev.style.top === next.style.top &&
    prev.style.height === next.style.height
  );
}

export const InferenceLogRow = React.memo(InferenceLogRowInner, areRowPropsEqual);
InferenceLogRow.displayName = 'InferenceLogRow';
