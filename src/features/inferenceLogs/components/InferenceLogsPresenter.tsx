import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { FixedSizeList } from 'react-window';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AsyncStatus,
  Badge,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  InferenceLogRecord,
  InferenceLogSortField,
  InferenceLogStatusFilter,
  Panel,
  SortDirection,
  StatCard,
} from '@/shared';
import type { RequestStats } from '../model/inferenceLogsSlice';
import type { ModelChartDatum } from './InferenceAnalyticsChart';
import { InferenceLogListData, InferenceLogRow } from './InferenceLogRow';

const InferenceAnalyticsChart = React.lazy(() => import('./InferenceAnalyticsChart'));

interface InferenceLogsPresenterProps {
  records: InferenceLogRecord[];
  nodes: EdgeNode[];
  totalCount?: number;
  status?: AsyncStatus;
  error?: string | null;
  requestStats?: RequestStats;
  canFlag?: boolean;
  lockedNodeId?: string;
  searchQuery?: string;
  statusFilter?: InferenceLogStatusFilter;
  modelFilter?: 'all' | EdgeModelId;
  nodeFilter?: 'all' | string;
  sortField?: InferenceLogSortField;
  sortDir?: SortDirection;
  onSearchChange?: (q: string) => void;
  onStatusFilterChange?: (status: InferenceLogStatusFilter) => void;
  onModelFilterChange?: (model: 'all' | EdgeModelId) => void;
  onNodeFilterChange?: (nodeId: 'all' | string) => void;
  onSortChange?: (field: InferenceLogSortField) => void;
  onToggleFlag: (recordId: string) => void;
  onClearAllFlags: () => void;
  onInspectLog?: (recordId: string) => void;
  onInspectNode: (nodeId: string) => void;
  onRefresh: () => void;
}

const MODEL_IDS = Object.keys(EDGE_MODELS) as EdgeModelId[];

const OuterScrollElement = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  (props, ref) => (
    <div
      ref={ref}
      data-testid="logs-scroll-container"
      className="virtual-logs-scroller"
      {...props}
    />
  )
);
OuterScrollElement.displayName = 'OuterScrollElement';

const SortIcon: React.FC<{
  field: InferenceLogSortField;
  sortField: InferenceLogSortField;
  sortDir: SortDirection;
}> = React.memo(({ field, sortField, sortDir }) => {
  if (sortField !== field) return <ArrowUpDown size={12} />;
  return sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />;
});
SortIcon.displayName = 'SortIcon';

export const InferenceLogsPresenter: React.FC<InferenceLogsPresenterProps> = React.memo(
  ({
    records,
    nodes,
    totalCount,
    status = 'succeeded',
    error = null,
    requestStats,
    canFlag = true,
    lockedNodeId,
    searchQuery: controlledSearch,
    statusFilter: controlledStatus,
    modelFilter: controlledModel,
    nodeFilter: controlledNode,
    sortField: controlledSortField,
    sortDir: controlledSortDir,
    onSearchChange,
    onStatusFilterChange,
    onModelFilterChange,
    onNodeFilterChange,
    onSortChange,
    onToggleFlag,
    onClearAllFlags,
    onInspectLog,
    onInspectNode,
    onRefresh,
  }) => {
    const isControlled = Boolean(onSearchChange);

    // Local fallbacks keep presenter directly testable in isolation
    const [localSearch, setLocalSearch] = useState('');
    const [localStatus, setLocalStatus] = useState<InferenceLogStatusFilter>('all');
    const [localModel, setLocalModel] = useState<'all' | EdgeModelId>('all');
    const [localNode, setLocalNode] = useState<'all' | string>(lockedNodeId ?? 'all');
    const [localSortField, setLocalSortField] = useState<InferenceLogSortField>('sequence');
    const [localSortDir, setLocalSortDir] = useState<SortDirection>('desc');
    const [showAnalytics, setShowAnalytics] = useState(false);

    useEffect(() => {
      if (lockedNodeId) setLocalNode(lockedNodeId);
    }, [lockedNodeId]);

    const searchQuery = isControlled ? (controlledSearch ?? '') : localSearch;
    const statusFilter = controlledStatus ?? localStatus;
    const modelFilter = controlledModel ?? localModel;
    const nodeFilter = lockedNodeId ?? controlledNode ?? localNode;
    const sortField = controlledSortField ?? localSortField;
    const sortDir = controlledSortDir ?? localSortDir;

    // When uncontrolled (standalone unit test), filter & sort locally
    const displayRecords = useMemo(() => {
      if (isControlled) return records;
      const q = searchQuery.trim().toLowerCase();
      const filtered = records.filter((row) => {
        if (statusFilter === 'flagged' && !row.flagged) return false;
        if (
          statusFilter !== 'all' &&
          statusFilter !== 'flagged' &&
          row.status !== statusFilter
        ) {
          return false;
        }
        if (modelFilter !== 'all' && row.modelId !== modelFilter) return false;
        if (nodeFilter !== 'all' && row.nodeId !== nodeFilter) return false;
        if (q) {
          const haystack =
            `${row.id} ${row.nodeId} ${row.nodeName} ${row.subjectName} ${row.modelId} ${row.vehicleOrRig} ${row.scenario}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
      const multiplier = sortDir === 'asc' ? 1 : -1;
      return [...filtered].sort((a, b) => (a[sortField] - b[sortField]) * multiplier);
    }, [isControlled, records, searchQuery, statusFilter, modelFilter, nodeFilter, sortField, sortDir]);

    const stats = useMemo(() => {
      let scoreSum = 0;
      let criticalCount = 0;
      let microsleepCount = 0;
      let flaggedCount = 0;
      const latencies = new Array<number>(displayRecords.length);

      for (let i = 0; i < displayRecords.length; i += 1) {
        const rec = displayRecords[i];
        scoreSum += rec.drowsinessScore;
        if (rec.status === 'critical') criticalCount += 1;
        if (rec.isMicrosleep) microsleepCount += 1;
        if (rec.flagged) flaggedCount += 1;
        latencies[i] = rec.inferenceLatencyMs;
      }

      latencies.sort((a, b) => a - b);
      const meanScore = displayRecords.length > 0 ? scoreSum / displayRecords.length : 0;
      const p95Latency =
        latencies.length > 0
          ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
          : 0;

      return { meanScore, p95Latency, criticalCount, microsleepCount, flaggedCount };
    }, [displayRecords]);

    const modelChartData = useMemo<ModelChartDatum[]>(() => {
      if (!showAnalytics) return [];
      const buckets = new Map<EdgeModelId, { count: number; latSum: number; critCount: number }>();
      for (const id of MODEL_IDS) {
        buckets.set(id, { count: 0, latSum: 0, critCount: 0 });
      }
      for (let i = 0; i < displayRecords.length; i += 1) {
        const r = displayRecords[i];
        const b = buckets.get(r.modelId);
        if (b) {
          b.count += 1;
          b.latSum += r.inferenceLatencyMs;
          if (r.status === 'critical') b.critCount += 1;
        }
      }
      return MODEL_IDS.map((modelId) => {
        const b = buckets.get(modelId)!;
        return {
          model: modelId.replace('-INT8', '').replace('-FP16', '').replace('-Pruned', ''),
          avgLatencyMs: b.count > 0 ? Number((b.latSum / b.count).toFixed(2)) : 0,
          criticalRatePct:
            b.count > 0 ? Number(((b.critCount / b.count) * 100).toFixed(1)) : 0,
          count: b.count,
        };
      });
    }, [showAnalytics, displayRecords]);

    const handleInspectLogSafe = useCallback(
      (recordId: string) => {
        if (onInspectLog) {
          onInspectLog(recordId);
        }
      },
      [onInspectLog]
    );

    const listData = useMemo<InferenceLogListData>(
      () => ({
        records: displayRecords,
        canFlag,
        onToggleFlag,
        onInspectLog: handleInspectLogSafe,
        onInspectNode,
      }),
      [displayRecords, canFlag, onToggleFlag, handleInspectLogSafe, onInspectNode]
    );

    const handleSort = useCallback(
      (field: InferenceLogSortField) => {
        if (onSortChange) {
          onSortChange(field);
          return;
        }
        setLocalSortField((prevField) => {
          if (prevField === field) {
            setLocalSortDir((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
            return prevField;
          }
          setLocalSortDir('desc');
          return field;
        });
      },
      [onSortChange]
    );

    const handleSearchInput = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        if (onSearchChange) {
          onSearchChange(e.target.value);
        } else {
          setLocalSearch(e.target.value);
        }
      },
      [onSearchChange]
    );

    const handleStatusInput = useCallback(
      (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value as InferenceLogStatusFilter;
        if (onStatusFilterChange) {
          onStatusFilterChange(value);
        } else {
          setLocalStatus(value);
        }
      },
      [onStatusFilterChange]
    );

    const handleModelInput = useCallback(
      (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value as 'all' | EdgeModelId;
        if (onModelFilterChange) {
          onModelFilterChange(value);
        } else {
          setLocalModel(value);
        }
      },
      [onModelFilterChange]
    );

    const handleNodeInput = useCallback(
      (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        if (onNodeFilterChange) {
          onNodeFilterChange(value);
        } else {
          setLocalNode(value);
        }
      },
      [onNodeFilterChange]
    );

    const itemKey = useCallback(
      (index: number, data: InferenceLogListData) => data.records[index]?.id ?? String(index),
      []
    );

    const effectiveTotal = totalCount ?? records.length;

    return (
      <div className="stack-lg" data-testid="logs-loaded">
        <div className="section-toolbar reveal-1">
          <div>
            <div className="accent-line" />
            <h1 className="page-heading">Inference Logs</h1>
            <p className="page-subheading">
              Reactive URL-synced search · Showing{' '}
              <span className="mono-accent">{displayRecords.length.toLocaleString()}</span> of{' '}
              <span className="mono">{effectiveTotal.toLocaleString()}</span> records
              {!canFlag && ' · Read-only role'}
            </p>
          </div>
          <div className="row-gap-sm wrap-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowAnalytics((prev) => !prev)}
            >
              <SlidersHorizontal size={13} />
              {showAnalytics ? 'Hide chart' : 'Show chart (Lazy)'}
            </button>
            {canFlag && stats.flaggedCount > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onClearAllFlags}>
                Clear flags ({stats.flaggedCount})
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
              <RefreshCw size={13} />
              Refresh
            </button>
          </div>
        </div>

        {requestStats && (
          <div className="diagnostics-bar reveal-1" data-testid="reactive-diagnostics-bar">
            <span className="diag-title">Reactive Request Pipeline</span>
            <span className="diag-chip">
              Dispatched: <strong>{requestStats.totalDispatched}</strong>
            </span>
            <span className="diag-chip">
              Completed: <strong>{requestStats.completed}</strong>
            </span>
            <span className="diag-chip diag-abort">
              Aborted (race-safe): <strong>{requestStats.aborted}</strong>
            </span>
            <span className="diag-chip diag-cache">
              Cache hits: <strong>{requestStats.deduplicated}</strong>
            </span>
            <span className="diag-chip">
              Last latency: <strong>{requestStats.lastLatencyMs} ms</strong>
            </span>
            {status === 'loading' && (
              <Badge tone="info">
                <Loader2 size={11} className="spin-icon" /> Syncing query...
              </Badge>
            )}
          </div>
        )}

        {error && (
          <div className="inline-alert inline-alert-danger" role="alert">
            <AlertTriangle size={14} />
            <span>{error}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
              Retry
            </button>
          </div>
        )}

        <div className="metrics-grid reveal-1">
          <StatCard
            label="Matched records"
            value={displayRecords.length.toLocaleString()}
            hint={`${effectiveTotal.toLocaleString()} total in store`}
            tone="accent"
          />
          <StatCard
            label="Mean drowsiness score"
            value={stats.meanScore.toFixed(3)}
            hint={`${stats.criticalCount.toLocaleString()} critical events`}
            tone={
              stats.meanScore >= 0.55
                ? 'danger'
                : stats.meanScore >= 0.38
                  ? 'warning'
                  : 'success'
            }
          />
          <StatCard
            label="P95 inference latency"
            value={`${stats.p95Latency.toFixed(2)} ms`}
            hint="On-device edge runtime"
            tone="default"
          />
          <StatCard
            label="Microsleeps / Flagged"
            value={`${stats.microsleepCount} / ${stats.flaggedCount}`}
            hint="Require verification"
            tone={stats.microsleepCount > 0 ? 'warning' : 'success'}
          />
        </div>

        {showAnalytics && (
          <Suspense
            fallback={<div className="async-loading-banner">Loading analytics chart module...</div>}
          >
            <InferenceAnalyticsChart data={modelChartData} />
          </Suspense>
        )}

        <Panel
          className="reveal-2"
          title="Telemetry Inference Records"
          subtitle="Debounced async query · AbortController cancellation · react-window virtualization"
        >
          <div className="logs-filter-bar">
            <label className="logs-search-box">
              <Search size={14} />
              <input
                data-testid="logs-search-input"
                type="text"
                placeholder="Search ID, device, driver, model, or scenario..."
                value={searchQuery}
                onChange={handleSearchInput}
              />
            </label>

            <select
              aria-label="Filter by status"
              data-testid="logs-status-select"
              className="toolbar-select"
              value={statusFilter}
              onChange={handleStatusInput}
            >
              <option value="all">All statuses</option>
              <option value="critical">Critical</option>
              <option value="warning">Warning</option>
              <option value="nominal">Nominal</option>
              <option value="flagged">Flagged only</option>
            </select>

            <select
              aria-label="Filter by model"
              data-testid="logs-model-select"
              className="toolbar-select"
              value={modelFilter}
              onChange={handleModelInput}
            >
              <option value="all">All models</option>
              {MODEL_IDS.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>

            {!lockedNodeId && (
              <select
                aria-label="Filter by device"
                data-testid="logs-node-select"
                className="toolbar-select"
                value={nodeFilter}
                onChange={handleNodeInput}
              >
                <option value="all">All devices</option>
                {nodes.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="virtual-logs-grid" role="table" aria-label="Inference Logs">
            <div className="virtual-logs-header" role="row">
              <div role="columnheader">
                <button
                  type="button"
                  className="sort-header-btn"
                  onClick={() => handleSort('sequence')}
                >
                  ID / Time <SortIcon field="sequence" sortField={sortField} sortDir={sortDir} />
                </button>
              </div>
              <div role="columnheader">Device / Driver</div>
              <div role="columnheader">Model</div>
              <div role="columnheader">
                <button
                  type="button"
                  className="sort-header-btn"
                  onClick={() => handleSort('ear')}
                >
                  EAR <SortIcon field="ear" sortField={sortField} sortDir={sortDir} />
                </button>
              </div>
              <div role="columnheader">
                <button
                  type="button"
                  className="sort-header-btn"
                  onClick={() => handleSort('perclos')}
                >
                  PERCLOS <SortIcon field="perclos" sortField={sortField} sortDir={sortDir} />
                </button>
              </div>
              <div role="columnheader">
                <button
                  type="button"
                  className="sort-header-btn"
                  onClick={() => handleSort('drowsinessScore')}
                >
                  Score{' '}
                  <SortIcon field="drowsinessScore" sortField={sortField} sortDir={sortDir} />
                </button>
              </div>
              <div role="columnheader">
                <button
                  type="button"
                  className="sort-header-btn"
                  onClick={() => handleSort('inferenceLatencyMs')}
                >
                  Latency{' '}
                  <SortIcon field="inferenceLatencyMs" sortField={sortField} sortDir={sortDir} />
                </button>
              </div>
              <div role="columnheader">Status</div>
              <div role="columnheader">Actions</div>
            </div>

            {status === 'loading' && displayRecords.length === 0 ? (
              <div className="empty-state">
                <Loader2 size={16} className="spin-icon" /> Loading matching inference records...
              </div>
            ) : displayRecords.length === 0 ? (
              <div className="empty-state">
                No inference records match the current URL query filters.
              </div>
            ) : (
              <FixedSizeList
                height={580}
                width="100%"
                itemCount={displayRecords.length}
                itemSize={58}
                overscanCount={5}
                itemData={listData}
                itemKey={itemKey}
                outerElementType={OuterScrollElement}
              >
                {InferenceLogRow}
              </FixedSizeList>
            )}
          </div>
        </Panel>
      </div>
    );
  }
);

InferenceLogsPresenter.displayName = 'InferenceLogsPresenter';
