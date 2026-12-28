import React, { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, Cpu, Database } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { AsyncStateBoundary, Badge, BadgeTone, EdgeNodeStatus } from '@/shared';
import { fetchEdgeNodeByIdAsync } from '../model/edgeNodesSlice';

const STATUS_TONE: Record<EdgeNodeStatus, BadgeTone> = {
  online: 'success',
  warning: 'warning',
  critical: 'danger',
  offline: 'neutral',
};

interface NodeDetailState {
  returnSearch?: string;
}

export const NodeDetailLayout: React.FC = () => {
  const { nodeId } = useParams<{ nodeId: string }>();
  const location = useLocation();
  const dispatch = useAppDispatch();

  const { selectedNodeDetail, detailStatus, detailError } = useAppSelector(
    (state) => state.edgeNodes
  );

  const returnSearch = (location.state as NodeDetailState | null)?.returnSearch ?? '';
  const backUrl = returnSearch ? `/nodes?${returnSearch}` : '/nodes';

  useEffect(() => {
    if (!nodeId) return;
    const promise = dispatch(fetchEdgeNodeByIdAsync(nodeId));
    return () => {
      promise.abort();
    };
  }, [dispatch, nodeId]);

  const handleRetry = () => {
    if (nodeId) {
      void dispatch(fetchEdgeNodeByIdAsync(nodeId));
    }
  };

  const activeNode = selectedNodeDetail?.id === nodeId ? selectedNodeDetail : null;

  return (
    <div className="stack-lg" data-testid="node-detail-layout">
      <div className="section-toolbar reveal-1">
        <div>
          <Link to={backUrl} className="back-inline-link">
            <ArrowLeft size={13} /> Back to Edge Devices
          </Link>
          <div className="accent-line" />
          <div className="row-gap-sm">
            <h1 className="page-heading">{activeNode ? activeNode.name : `Node ${nodeId}`}</h1>
            {activeNode && (
              <Badge tone={STATUS_TONE[activeNode.status]}>{activeNode.status}</Badge>
            )}
          </div>
          <p className="page-subheading">
            {activeNode
              ? `${activeNode.hardware} · ${activeNode.vehicleOrRig} · ${activeNode.id}`
              : `Dynamic nested route /nodes/${nodeId}/*`}
          </p>
        </div>

        {activeNode && (
          <div className="node-header-chips">
            <span className="diag-chip">
              Battery: <strong>{activeNode.batteryPct}%</strong>
            </span>
            <span className="diag-chip">
              CPU: <strong>{activeNode.cpuLoadPct}%</strong>
            </span>
            <span className="diag-chip">
              Model: <strong>{activeNode.activeModel}</strong>
            </span>
          </div>
        )}
      </div>

      <nav className="subtab-nav" aria-label="Node workspace tabs">
        <NavLink
          to={`/nodes/${nodeId}/overview`}
          className={({ isActive }) => `subtab-link ${isActive ? 'active' : ''}`}
        >
          <Cpu size={14} /> Overview
        </NavLink>
        <NavLink
          to={`/nodes/${nodeId}/telemetry`}
          className={({ isActive }) => `subtab-link ${isActive ? 'active' : ''}`}
        >
          <Activity size={14} /> Telemetry
        </NavLink>
        <NavLink
          to={`/nodes/${nodeId}/logs`}
          className={({ isActive }) => `subtab-link ${isActive ? 'active' : ''}`}
        >
          <Database size={14} /> Scoped Logs
        </NavLink>
      </nav>

      <AsyncStateBoundary
        status={detailStatus}
        error={detailError}
        hasData={Boolean(activeNode)}
        onRetry={handleRetry}
        loadingLabel={`Loading edge node ${nodeId}...`}
      >
        {activeNode && <Outlet context={{ node: activeNode }} />}
      </AsyncStateBoundary>
    </div>
  );
};

export default NodeDetailLayout;
