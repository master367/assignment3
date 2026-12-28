import React, { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Flag, Lock } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { hasPermission } from '@/features/auth/model/rbac';
import {
  AsyncStateBoundary,
  Badge,
  BadgeTone,
  EDGE_MODELS,
  InferenceLogStatus,
  Panel,
  StatCard,
} from '@/shared';
import {
  fetchInferenceLogByIdAsync,
  toggleLogFlagAsync,
} from '../model/inferenceLogsSlice';
import { formatLogTimestamp } from '../utils/formatters';

const STATUS_TONE: Record<InferenceLogStatus, BadgeTone> = {
  nominal: 'success',
  warning: 'warning',
  critical: 'danger',
};

interface DetailLocationState {
  returnSearch?: string;
}

export const InferenceLogDetailContainer: React.FC = () => {
  const { logId } = useParams<{ logId: string }>();
  const location = useLocation();
  const dispatch = useAppDispatch();

  const { selectedLog, selectedLogStatus, selectedLogError } = useAppSelector(
    (state) => state.inferenceLogs
  );
  const accessLevel = useAppSelector((state) => state.auth.profile.accessLevel);
  const canFlag = hasPermission(accessLevel, 'logs:flag');
  const canViewNodes = hasPermission(accessLevel, 'nodes:view');

  const returnSearch = (location.state as DetailLocationState | null)?.returnSearch ?? '';
  const backToLogsUrl = returnSearch ? `/logs?${returnSearch}` : '/logs';

  useEffect(() => {
    if (!logId) return;
    const promise = dispatch(fetchInferenceLogByIdAsync(logId));
    return () => {
      promise.abort();
    };
  }, [dispatch, logId]);

  const handleRetry = () => {
    if (logId) {
      void dispatch(fetchInferenceLogByIdAsync(logId));
    }
  };

  const handleToggleFlag = () => {
    if (selectedLog && canFlag) {
      void dispatch(toggleLogFlagAsync(selectedLog.id));
    }
  };

  const modelSpec = selectedLog ? EDGE_MODELS[selectedLog.modelId] : undefined;

  return (
    <div className="stack-lg" data-testid="log-detail-page">
      <div className="section-toolbar reveal-1">
        <div>
          <Link to={backToLogsUrl} className="back-inline-link" data-testid="back-to-logs-link">
            <ArrowLeft size={13} />
            Back to Inference Logs
            {returnSearch && <span className="mono-dim"> (filters preserved)</span>}
          </Link>
          <div className="accent-line" />
          <h1 className="page-heading">Inference Record {logId}</h1>
          <p className="page-subheading">
            Dynamic route parameter <code className="mono-accent">:logId = {logId}</code>
          </p>
        </div>

        {selectedLog && (
          <div className="row-gap-sm wrap-actions">
            {canFlag ? (
              <button
                type="button"
                className={`btn btn-sm ${selectedLog.flagged ? 'btn-warning' : 'btn-primary'}`}
                onClick={handleToggleFlag}
              >
                <Flag size={13} />
                {selectedLog.flagged ? 'Unflag record' : 'Flag for review'}
              </button>
            ) : (
              <Badge tone="neutral">
                <Lock size={11} /> Read-only ({accessLevel})
              </Badge>
            )}
            <Link
              to={
                canViewNodes
                  ? `/nodes/${selectedLog.nodeId}/telemetry`
                  : `/telemetry?node=${encodeURIComponent(selectedLog.nodeId)}`
              }
              className="btn btn-ghost btn-sm"
            >
              Open telemetry <ArrowUpRight size={13} />
            </Link>
          </div>
        )}
      </div>

      <AsyncStateBoundary
        status={selectedLogStatus}
        error={selectedLogError}
        hasData={Boolean(selectedLog && selectedLog.id === logId)}
        onRetry={handleRetry}
        loadingLabel={`Loading physiological inference record ${logId}...`}
      >
        {selectedLog && (
          <>
            <div className="metrics-grid reveal-1">
              <StatCard
                label="Drowsiness score"
                value={selectedLog.drowsinessScore.toFixed(3)}
                hint={`Status: ${selectedLog.status.toUpperCase()}`}
                tone={
                  selectedLog.status === 'critical'
                    ? 'danger'
                    : selectedLog.status === 'warning'
                      ? 'warning'
                      : 'success'
                }
              />
              <StatCard
                label="Eye Aspect Ratio (EAR)"
                value={selectedLog.ear.toFixed(3)}
                hint={selectedLog.isMicrosleep ? 'Microsleep detected' : 'Normal blink profile'}
                tone={selectedLog.isMicrosleep ? 'danger' : 'default'}
              />
              <StatCard
                label="PERCLOS (%)"
                value={`${selectedLog.perclos.toFixed(1)}%`}
                hint={`Head pitch: ${selectedLog.headPitchDeg}°`}
                tone="accent"
              />
              <StatCard
                label="Edge Latency"
                value={`${selectedLog.inferenceLatencyMs.toFixed(2)} ms`}
                hint={selectedLog.modelId}
                tone="default"
              />
            </div>

            <div className="two-col-grid reveal-2">
              <Panel
                title="Biometric & Signal Channels"
                subtitle={`Captured ${formatLogTimestamp(selectedLog.timestamp)} (UTC)`}
                actions={
                  <Badge tone={STATUS_TONE[selectedLog.status]}>{selectedLog.status}</Badge>
                }
              >
                <div className="detail-kv-grid">
                  <div>
                    <span>Record ID</span>
                    <strong className="mono">{selectedLog.id}</strong>
                  </div>
                  <div>
                    <span>Sequence</span>
                    <strong className="mono">#{selectedLog.sequence}</strong>
                  </div>
                  <div>
                    <span>Scenario</span>
                    <strong>{selectedLog.scenario.replace('_', ' ')}</strong>
                  </div>
                  <div>
                    <span>HRV RMSSD</span>
                    <strong className="mono">{selectedLog.hrvRmssdMs} ms</strong>
                  </div>
                  <div>
                    <span>EEG Theta / Alpha</span>
                    <strong className="mono">{selectedLog.eegThetaAlphaRatio}</strong>
                  </div>
                  <div>
                    <span>Head Pitch</span>
                    <strong className="mono">{selectedLog.headPitchDeg}°</strong>
                  </div>
                  <div>
                    <span>Microsleep Flag</span>
                    <strong>{selectedLog.isMicrosleep ? 'YES (µSleep)' : 'No'}</strong>
                  </div>
                  <div>
                    <span>Review Flag</span>
                    <strong>{selectedLog.flagged ? 'Flagged for QA' : 'Unflagged'}</strong>
                  </div>
                </div>
              </Panel>

              <Panel title="Edge Device & Model Context" subtitle={selectedLog.vehicleOrRig}>
                <div className="detail-kv-grid">
                  <div>
                    <span>Edge Node</span>
                    <strong>{selectedLog.nodeName}</strong>
                  </div>
                  <div>
                    <span>Node ID</span>
                    <strong className="mono">{selectedLog.nodeId}</strong>
                  </div>
                  <div>
                    <span>Driver / Subject</span>
                    <strong>{selectedLog.subjectName}</strong>
                  </div>
                  <div>
                    <span>Model</span>
                    <strong>{modelSpec?.name ?? selectedLog.modelId}</strong>
                  </div>
                  <div>
                    <span>Quantization</span>
                    <strong>{modelSpec?.quantization ?? '—'}</strong>
                  </div>
                  <div>
                    <span>Model F1 / Memory</span>
                    <strong className="mono">
                      {modelSpec ? `${modelSpec.f1Score} / ${modelSpec.memoryKb} KB` : '—'}
                    </strong>
                  </div>
                </div>
              </Panel>
            </div>
          </>
        )}
      </AsyncStateBoundary>
    </div>
  );
};

export default InferenceLogDetailContainer;
