import React, { useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { pushRealtimeAlert } from '@/features/alertsSettings/model/alertsSettingsSlice';
import { hasPermission } from '@/features/auth/model/rbac';
import {
  AsyncStateBoundary,
  CreateEdgeNodePayload,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNodeStatus,
} from '@/shared';
import { EdgeNodesPresenter } from '../components/EdgeNodesPresenter';
import {
  calibrateNodeAsync,
  createEdgeNodeAsync,
  deployNodeModelAsync,
  fetchEdgeNodesAsync,
  selectEdgeNode,
} from '../model/edgeNodesSlice';

export const EdgeNodesContainer: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { nodes, selectedNodeId, busyNodeId, status, error } = useAppSelector(
    (state) => state.edgeNodes
  );
  const accessLevel = useAppSelector((state) => state.auth.profile.accessLevel);
  const canManageNodes = hasPermission(accessLevel, 'nodes:manage');

  const searchQuery = searchParams.get('q') ?? '';
  const statusFilter = (searchParams.get('status') ?? 'all') as 'all' | EdgeNodeStatus;

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
  }, [status, dispatch]);

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => {
            if (!v || v === 'all') next.delete(k);
            else next.set(k, v);
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleRefresh = useCallback(() => {
    void dispatch(fetchEdgeNodesAsync());
  }, [dispatch]);

  const handleDeployModel = useCallback(
    async (nodeId: string, modelId: EdgeModelId) => {
      if (!canManageNodes) return;
      try {
        const updatedNode = await dispatch(
          deployNodeModelAsync({ nodeId, modelId })
        ).unwrap();
        const spec = EDGE_MODELS[modelId];
        dispatch(
          pushRealtimeAlert({
            id: `ALT-OTA-${Date.now()}`,
            nodeId: updatedNode.id,
            nodeName: updatedNode.name,
            timestamp: new Date().toISOString(),
            severity: 'info',
            metric: 'OTA Model Deployment',
            observedValue: spec.avgLatencyMs,
            thresholdValue: 15.0,
            message: `Switched edge inference runtime to ${spec.name} (${spec.memoryKb} KB, ${spec.avgLatencyMs} ms).`,
            acknowledged: false,
          })
        );
      } catch {
        // Handled by slice rejected reducer
      }
    },
    [dispatch, canManageNodes]
  );

  const handleCalibrateNode = useCallback(
    (nodeId: string) => {
      if (!canManageNodes) return;
      void dispatch(calibrateNodeAsync(nodeId));
    },
    [dispatch, canManageNodes]
  );

  const handleInspectTelemetry = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      navigate(`/nodes/${nodeId}/telemetry`, {
        state: { returnSearch: searchParams.toString() },
      });
    },
    [dispatch, navigate, searchParams]
  );

  const handleOpenNodeDetail = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      navigate(`/nodes/${nodeId}/overview`, {
        state: { returnSearch: searchParams.toString() },
      });
    },
    [dispatch, navigate, searchParams]
  );

  const handleCreateNode = useCallback(
    (payload: CreateEdgeNodePayload) => {
      if (!canManageNodes) return;
      void dispatch(createEdgeNodeAsync(payload));
    },
    [dispatch, canManageNodes]
  );

  const handleSelectNode = useCallback(
    (id: string) => {
      dispatch(selectEdgeNode(id));
    },
    [dispatch]
  );

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={nodes.length > 0}
      onRetry={handleRefresh}
      loadingLabel="Synchronizing Edge Hardware Fleet..."
    >
      <EdgeNodesPresenter
        nodes={nodes}
        selectedNodeId={selectedNodeId}
        busyNodeId={busyNodeId}
        isAdmin={canManageNodes}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        onSearchChange={(q) => updateParams({ q: q || null })}
        onStatusFilterChange={(next) => updateParams({ status: next })}
        onSelectNode={handleSelectNode}
        onDeployModel={handleDeployModel}
        onCalibrateNode={handleCalibrateNode}
        onInspectTelemetry={handleInspectTelemetry}
        onOpenNodeDetail={handleOpenNodeDetail}
        onCreateNode={handleCreateNode}
        onRefresh={handleRefresh}
      />
    </AsyncStateBoundary>
  );
};

export default EdgeNodesContainer;
