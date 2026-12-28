import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Plus, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import {
  Badge,
  BadgeTone,
  CreateEdgeNodePayload,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  EdgeNodeStatus,
  Panel,
} from '@/shared';

interface EdgeNodesPresenterProps {
  nodes: EdgeNode[];
  selectedNodeId: string;
  busyNodeId: string | null;
  isAdmin: boolean;
  searchQuery?: string;
  statusFilter?: 'all' | EdgeNodeStatus;
  onSearchChange?: (q: string) => void;
  onStatusFilterChange?: (status: 'all' | EdgeNodeStatus) => void;
  onSelectNode: (nodeId: string) => void;
  onDeployModel: (nodeId: string, modelId: EdgeModelId) => void;
  onCalibrateNode: (nodeId: string) => void;
  onInspectTelemetry: (nodeId: string) => void;
  onOpenNodeDetail?: (nodeId: string) => void;
  onCreateNode: (payload: CreateEdgeNodePayload) => void;
  onRefresh: () => void;
}

const STATUS_TONE: Record<EdgeNodeStatus, BadgeTone> = {
  online: 'success',
  warning: 'warning',
  critical: 'danger',
  offline: 'neutral',
};

const MODEL_IDS = Object.keys(EDGE_MODELS) as EdgeModelId[];

const EdgeNodeCard: React.FC<{
  node: EdgeNode;
  isSelected: boolean;
  isBusy: boolean;
  isAdmin: boolean;
  onSelectNode: (nodeId: string) => void;
  onDeployModel: (nodeId: string, modelId: EdgeModelId) => void;
  onCalibrateNode: (nodeId: string) => void;
  onInspectTelemetry: (nodeId: string) => void;
  onOpenNodeDetail?: (nodeId: string) => void;
}> = React.memo(
  ({
    node,
    isSelected,
    isBusy,
    isAdmin,
    onSelectNode,
    onDeployModel,
    onCalibrateNode,
    onInspectTelemetry,
    onOpenNodeDetail,
  }) => {
    const modelSpec = EDGE_MODELS[node.activeModel];
    return (
      <article
        className={`edge-node-card ${isSelected ? 'selected' : ''}`}
        onClick={() => onSelectNode(node.id)}
      >
        <div className="node-card-top">
          <div>
            <div className="row-gap-sm">
              <strong>{node.name}</strong>
              <Badge tone={STATUS_TONE[node.status]}>{node.status}</Badge>
            </div>
            <p className="node-hw">{node.hardware}</p>
          </div>
          <span className="mono-dim">{node.id}</span>
        </div>

        <div className="node-meta-rows">
          <div>
            <span>Vehicle / Rig</span>
            <strong>{node.vehicleOrRig}</strong>
          </div>
          <div>
            <span>Driver / Subject</span>
            <strong>{node.subjectName}</strong>
          </div>
        </div>

        <div className="node-metrics-strip">
          <div>
            <span>Score</span>
            <strong
              className={node.currentDrowsinessScore >= 0.68 ? 'text-danger' : 'text-accent'}
            >
              {node.currentDrowsinessScore.toFixed(2)}
            </strong>
          </div>
          <div>
            <span>PERCLOS</span>
            <strong>{node.meanPerclos}%</strong>
          </div>
          <div>
            <span>Latency</span>
            <strong>{modelSpec.avgLatencyMs} ms</strong>
          </div>
          <div>
            <span>CPU</span>
            <strong>{node.cpuLoadPct}%</strong>
          </div>
        </div>

        <div className="progress-track" title={`CPU Load ${node.cpuLoadPct}%`}>
          <div className="progress-fill" style={{ width: `${node.cpuLoadPct}%` }} />
        </div>

        <div className="node-model-row" onClick={(e) => e.stopPropagation()}>
          <label className="field">
            <span>Model</span>
            <select
              disabled={!isAdmin || isBusy}
              value={node.activeModel}
              onChange={(e) => onDeployModel(node.id, e.target.value as EdgeModelId)}
            >
              {MODEL_IDS.map((id) => (
                <option key={id} value={id}>
                  {id} · {EDGE_MODELS[id].avgLatencyMs}ms · F1 {EDGE_MODELS[id].f1Score}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="node-card-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            disabled={!isAdmin || isBusy}
            className="btn btn-ghost btn-sm"
            onClick={() => onCalibrateNode(node.id)}
          >
            <SlidersHorizontal size={13} />
            {isBusy ? 'Updating...' : 'Calibrate'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() =>
              onOpenNodeDetail ? onOpenNodeDetail(node.id) : onInspectTelemetry(node.id)
            }
          >
            {onOpenNodeDetail ? 'Open workspace' : 'Open telemetry'}
            <ArrowUpRight size={13} />
          </button>
        </div>
      </article>
    );
  }
);
EdgeNodeCard.displayName = 'EdgeNodeCard';

export const EdgeNodesPresenter: React.FC<EdgeNodesPresenterProps> = React.memo(
  ({
    nodes,
    selectedNodeId,
    busyNodeId,
    isAdmin,
    searchQuery = '',
    statusFilter = 'all',
    onSearchChange,
    onStatusFilterChange,
    onSelectNode,
    onDeployModel,
    onCalibrateNode,
    onInspectTelemetry,
    onOpenNodeDetail,
    onCreateNode,
    onRefresh,
  }) => {
    const [showForm, setShowForm] = useState(false);
    const [name, setName] = useState('');
    const [hardware, setHardware] = useState('NVIDIA Jetson Orin Nano');
    const [vehicleOrRig, setVehicleOrRig] = useState('');
    const [subjectName, setSubjectName] = useState('');
    const [activeModel, setActiveModel] = useState<EdgeModelId>('TinyTCN-INT8');
    const [samplingRateHz, setSamplingRateHz] = useState(30);

    const filteredNodes = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return nodes.filter((n) => {
        if (statusFilter !== 'all' && n.status !== statusFilter) return false;
        if (q) {
          const hay =
            `${n.id} ${n.name} ${n.hardware} ${n.vehicleOrRig} ${n.subjectName} ${n.activeModel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [nodes, searchQuery, statusFilter]);

    const handleCreateSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim() || !vehicleOrRig.trim() || !subjectName.trim()) return;
      onCreateNode({
        name: name.trim(),
        hardware: hardware.trim(),
        vehicleOrRig: vehicleOrRig.trim(),
        subjectName: subjectName.trim(),
        activeModel,
        samplingRateHz,
      });
      setName('');
      setVehicleOrRig('');
      setSubjectName('');
      setShowForm(false);
    };

    return (
      <div className="stack-lg" data-testid="nodes-page">
        <div className="section-toolbar reveal-1">
          <div>
            <div className="accent-line" />
            <h1 className="page-heading">Edge Devices</h1>
            <p className="page-subheading">
              Manage edge hardware, OTA models, and nested device workspaces
            </p>
          </div>
          <div className="row-gap-sm">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
              <RefreshCw size={13} />
              Refresh
            </button>
            {isAdmin ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowForm((v) => !v)}
              >
                <Plus size={13} />
                {showForm ? 'Cancel' : 'Add device'}
              </button>
            ) : (
              <Badge tone="neutral">Read-only</Badge>
            )}
          </div>
        </div>

        <Panel className="reveal-2" title={`Active devices (${filteredNodes.length})`}>
          {(onSearchChange || onStatusFilterChange) && (
            <div className="logs-filter-bar">
              {onSearchChange && (
                <label className="logs-search-box">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Filter devices by ID, hardware, vehicle, or model..."
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                  />
                </label>
              )}
              {onStatusFilterChange && (
                <select
                  aria-label="Filter devices by status"
                  className="toolbar-select"
                  value={statusFilter}
                  onChange={(e) =>
                    onStatusFilterChange(e.target.value as 'all' | EdgeNodeStatus)
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="online">Online</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                  <option value="offline">Offline</option>
                </select>
              )}
            </div>
          )}

          {showForm && (
            <form className="inline-form-card" onSubmit={handleCreateSubmit}>
              <h3>Add edge device</h3>
              <div className="form-grid-3">
                <label className="field">
                  <span>Device name</span>
                  <input
                    type="text"
                    placeholder="e.g. Jetson Cabin Unit #06"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Hardware</span>
                  <input
                    type="text"
                    value={hardware}
                    onChange={(e) => setHardware(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Vehicle / Rig</span>
                  <input
                    type="text"
                    placeholder="e.g. Night Shuttle #12"
                    value={vehicleOrRig}
                    onChange={(e) => setVehicleOrRig(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Driver / Subject</span>
                  <input
                    type="text"
                    placeholder="e.g. E. Suleimenov"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Model</span>
                  <select
                    value={activeModel}
                    onChange={(e) => setActiveModel(e.target.value as EdgeModelId)}
                  >
                    {MODEL_IDS.map((id) => (
                      <option key={id} value={id}>
                        {id} ({EDGE_MODELS[id].avgLatencyMs} ms)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Sampling rate</span>
                  <select
                    value={samplingRateHz}
                    onChange={(e) => setSamplingRateHz(Number(e.target.value))}
                  >
                    <option value={30}>30 Hz</option>
                    <option value={50}>50 Hz</option>
                    <option value={60}>60 Hz</option>
                  </select>
                </label>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  Save device
                </button>
              </div>
            </form>
          )}

          {filteredNodes.length === 0 ? (
            <div className="empty-state">No edge devices match the current filters.</div>
          ) : (
            <div className="node-card-grid">
              {filteredNodes.map((node) => (
                <EdgeNodeCard
                  key={node.id}
                  node={node}
                  isSelected={node.id === selectedNodeId}
                  isBusy={busyNodeId === node.id}
                  isAdmin={isAdmin}
                  onSelectNode={onSelectNode}
                  onDeployModel={onDeployModel}
                  onCalibrateNode={onCalibrateNode}
                  onInspectTelemetry={onInspectTelemetry}
                  onOpenNodeDetail={onOpenNodeDetail}
                />
              ))}
            </div>
          )}
        </Panel>
      </div>
    );
  }
);

EdgeNodesPresenter.displayName = 'EdgeNodesPresenter';
