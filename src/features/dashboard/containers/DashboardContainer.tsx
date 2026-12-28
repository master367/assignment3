import React, { useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  fetchAlertsAndSettingsAsync,
  selectUnreadAlertsCount,
} from '@/features/alertsSettings/model/alertsSettingsSlice';
import { hasPermission } from '@/features/auth/model/rbac';
import {
  fetchEdgeNodesAsync,
  selectEdgeNode,
  selectFleetMeanLatencyMs,
} from '@/features/edgeNodes/model/edgeNodesSlice';
import { AsyncStateBoundary } from '@/shared';
import { DashboardPresenter } from '../components/DashboardPresenter';
import { fetchDashboardAsync } from '../model/dashboardSlice';

export const DashboardContainer: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { summary, status, error } = useAppSelector((state) => state.dashboard);
  const { nodes, status: nodesStatus } = useAppSelector((state) => state.edgeNodes);
  const { settings, status: alertsStatus } = useAppSelector((state) => state.alertsSettings);
  const accessLevel = useAppSelector((state) => state.auth.profile.accessLevel);
  const fleetMeanLatencyMs = useAppSelector(selectFleetMeanLatencyMs);
  const unreadAlertsCount = useAppSelector(selectUnreadAlertsCount);

  const canViewAlerts = hasPermission(accessLevel, 'alerts:view');
  const canViewNodes = hasPermission(accessLevel, 'nodes:view');

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchDashboardAsync());
    }
    if (nodesStatus === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
    if (alertsStatus === 'idle') {
      void dispatch(fetchAlertsAndSettingsAsync());
    }
  }, [status, nodesStatus, alertsStatus, dispatch]);

  const handleRefresh = useCallback(() => {
    void dispatch(fetchDashboardAsync());
    void dispatch(fetchEdgeNodesAsync());
  }, [dispatch]);

  const handleInspectNode = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      if (canViewNodes) {
        navigate(`/nodes/${nodeId}/telemetry`);
      } else {
        navigate(`/telemetry?node=${encodeURIComponent(nodeId)}`);
      }
    },
    [dispatch, navigate, canViewNodes]
  );

  const handleOpenAlerts = useCallback(() => {
    if (canViewAlerts) {
      navigate('/alerts');
    } else {
      navigate('/unauthorized', {
        state: {
          from: { pathname: '/alerts' },
          requiredRoles: ['admin', 'manager'],
          requiredPermission: 'alerts:view',
        },
      });
    }
  }, [navigate, canViewAlerts]);

  const breachNodesCount = useMemo(
    () => nodes.filter((n) => n.currentDrowsinessScore >= settings.drowsinessThreshold).length,
    [nodes, settings.drowsinessThreshold]
  );

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={Boolean(summary)}
      onRetry={handleRefresh}
      loadingLabel="Aggregating Edge Fleet KPIs and Benchmarks..."
    >
      {summary && (
        <DashboardPresenter
          summary={summary}
          nodes={nodes}
          fleetMeanLatencyMs={fleetMeanLatencyMs}
          unreadAlertsCount={unreadAlertsCount}
          breachNodesCount={breachNodesCount}
          drowsinessThreshold={settings.drowsinessThreshold}
          onInspectNode={handleInspectNode}
          onOpenAlerts={handleOpenAlerts}
          onRefresh={handleRefresh}
        />
      )}
    </AsyncStateBoundary>
  );
};

export default DashboardContainer;
