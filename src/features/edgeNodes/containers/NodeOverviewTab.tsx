import React from 'react';
import { useOutletContext } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { pushRealtimeAlert } from '@/features/alertsSettings/model/alertsSettingsSlice';
import { hasPermission } from '@/features/auth/model/rbac';
import { EDGE_MODELS, EdgeModelId, EdgeNode, Panel, StatCard } from '@/shared';
import { calibrateNodeAsync, deployNodeModelAsync } from '../model/edgeNodesSlice';

const MODEL_IDS = Object.keys(EDGE_MODELS) as EdgeModelId[];

export const NodeOverviewTab: React.FC = () => {
  const { node } = useOutletContext<{ node: EdgeNode }>();
  const dispatch = useAppDispatch();
  const busyNodeId = useAppSelector((state) => state.edgeNodes.busyNodeId);
  const accessLevel = useAppSelector((state) => state.auth.profile.accessLevel);
  const canManage = hasPermission(accessLevel, 'nodes:manage');
  const isBusy = busyNodeId === node.id;
  const spec = EDGE_MODELS[node.activeModel];

  const handleDeploy = async (modelId: EdgeModelId) => {
    try {
      const updated = await dispatch(
        deployNodeModelAsync({ nodeId: node.id, modelId })
      ).unwrap();
      dispatch(
        pushRealtimeAlert({
          id: `ALT-OTA-${Date.now()}`,
          nodeId: updated.id,
          nodeName: updated.name,
          timestamp: new Date().toISOString(),
          severity: 'info',
          metric: 'OTA Model Deployment',
          observedValue: EDGE_MODELS[modelId].avgLatencyMs,
          thresholdValue: 15.0,
          message: `Deployed ${modelId} to ${updated.name} via nested node workspace.`,
          acknowledged: false,
        })
      );
    } catch {
      // Handled by slice
    }
  };

  return (
    <div className="stack-lg" data-testid="node-overview-tab">
      <div className="metrics-grid">
        <StatCard
          label="Current Drowsiness Score"
          value={node.currentDrowsinessScore.toFixed(2)}
          hint={`Baseline EAR ${node.baselineEar}`}
          tone={node.currentDrowsinessScore >= 0.68 ? 'danger' : 'success'}
        />
        <StatCard
          label="Mean PERCLOS"
          value={`${node.meanPerclos}%`}
          hint={`Sampling ${node.samplingRateHz} Hz`}
          tone="accent"
        />
        <StatCard
          label="Active Model Latency"
          value={`${spec.avgLatencyMs} ms`}
          hint={`F1 ${spec.f1Score} · ${spec.memoryKb} KB`}
          tone="default"
        />
        <StatCard
          label="Power Draw"
          value={`${spec.powerDrawMw} mW`}
          hint={spec.quantization}
          tone="default"
        />
      </div>

      <div className="two-col-grid">
        <Panel title="Hardware & Subject Profile" subtitle={node.id}>
          <div className="detail-kv-grid">
            <div>
              <span>Hardware</span>
              <strong>{node.hardware}</strong>
            </div>
            <div>
              <span>Vehicle / Rig</span>
              <strong>{node.vehicleOrRig}</strong>
            </div>
            <div>
              <span>Assigned Subject</span>
              <strong>{node.subjectName}</strong>
            </div>
            <div>
              <span>Last Sync</span>
              <strong className="mono">
                {new Date(node.lastSyncIso).toLocaleTimeString('en-GB', { hour12: false })}
              </strong>
            </div>
          </div>
        </Panel>

        <Panel title="OTA Model & Calibration" subtitle="Requires Manager or Admin role">
          <div className="form-stack">
            <label className="field">
              <span>Deployed Model</span>
              <select
                disabled={!canManage || isBusy}
                value={node.activeModel}
                onChange={(e) => {
                  void handleDeploy(e.target.value as EdgeModelId);
                }}
              >
                {MODEL_IDS.map((id) => (
                  <option key={id} value={id}>
                    {id} · {EDGE_MODELS[id].avgLatencyMs}ms · F1 {EDGE_MODELS[id].f1Score}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!canManage || isBusy}
                onClick={() => {
                  void dispatch(calibrateNodeAsync(node.id));
                }}
              >
                <SlidersHorizontal size={13} />
                {isBusy ? 'Updating...' : 'Calibrate baseline'}
              </button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default NodeOverviewTab;
