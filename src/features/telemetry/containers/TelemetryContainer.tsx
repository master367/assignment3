import React, { useCallback, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { pushRealtimeAlert } from '@/features/alertsSettings/model/alertsSettingsSlice';
import { hasPermission } from '@/features/auth/model/rbac';
import {
  fetchEdgeNodesAsync,
  selectEdgeNode,
  selectSelectedEdgeNode,
  updateNodeLiveMetrics,
} from '@/features/edgeNodes/model/edgeNodesSlice';
import {
  AsyncStateBoundary,
  StreamScenario,
  TelemetrySample,
  useSlidingWindowAnalysis,
  useTimeSeriesStream,
} from '@/shared';
import { TelemetryPresenter } from '../components/TelemetryPresenter';
import {
  appendLiveSample,
  fetchTelemetryAsync,
  setChannelTab,
  setStreamScenario,
  TelemetryChannelTab,
  toggleLiveStream,
} from '../model/telemetrySlice';

interface TelemetryContainerProps {
  lockedNodeId?: string;
}

const VALID_SCENARIOS: StreamScenario[] = [
  'nominal',
  'gradual_fatigue',
  'microsleep_burst',
  'sensor_noise',
];

export const TelemetryContainer: React.FC<TelemetryContainerProps> = ({ lockedNodeId }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { nodes, status: nodesStatus } = useAppSelector((state) => state.edgeNodes);
  const selectedNodeFromStore = useAppSelector(selectSelectedEdgeNode);
  const settings = useAppSelector((state) => state.alertsSettings.settings);
  const accessLevel = useAppSelector((state) => state.auth.profile.accessLevel);
  const {
    samples,
    loadedForNodeId,
    scenario,
    isStreaming,
    activeChannelTab,
    status,
    error,
  } = useAppSelector((state) => state.telemetry);

  const canManageSettings = hasPermission(accessLevel, 'settings:manage');
  const urlNodeId = lockedNodeId ?? searchParams.get('node');
  const urlScenario = searchParams.get('scenario') as StreamScenario | null;

  const selectedNode =
    (urlNodeId ? nodes.find((n) => n.id === urlNodeId) : undefined) ?? selectedNodeFromStore;

  const lastAlertTsRef = useRef<number>(0);

  useEffect(() => {
    if (nodesStatus === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
  }, [nodesStatus, dispatch]);

  // Sync URL query params into Redux selection
  useEffect(() => {
    if (urlNodeId && nodes.some((n) => n.id === urlNodeId)) {
      dispatch(selectEdgeNode(urlNodeId));
    }
  }, [urlNodeId, nodes, dispatch]);

  useEffect(() => {
    if (urlScenario && VALID_SCENARIOS.includes(urlScenario) && urlScenario !== scenario) {
      dispatch(setStreamScenario(urlScenario));
    }
  }, [urlScenario, scenario, dispatch]);

  useEffect(() => {
    if (selectedNode && loadedForNodeId !== selectedNode.id && status !== 'loading') {
      void dispatch(
        fetchTelemetryAsync({
          nodeId: selectedNode.id,
          windowSec: Math.max(40, settings.windowSizeSec),
          scenario,
        })
      );
    }
  }, [selectedNode, loadedForNodeId, status, settings.windowSizeSec, scenario, dispatch]);

  const metrics = useSlidingWindowAnalysis(samples, settings);
  const lastSample = samples[samples.length - 1];

  const handleStreamSample = useCallback(
    (sample: TelemetrySample) => {
      dispatch(appendLiveSample(sample));
      if (!selectedNode) return;

      dispatch(
        updateNodeLiveMetrics({
          nodeId: selectedNode.id,
          drowsinessScore: sample.drowsinessScore,
          perclos: sample.perclos,
        })
      );

      const now = Date.now();
      if (
        settings.autoAlertOnStream &&
        sample.drowsinessScore >= settings.drowsinessThreshold &&
        now - lastAlertTsRef.current > 10_000
      ) {
        lastAlertTsRef.current = now;
        dispatch(
          pushRealtimeAlert({
            id: `ALT-LIVE-${now}`,
            nodeId: selectedNode.id,
            nodeName: selectedNode.name,
            timestamp: new Date(now).toISOString(),
            severity: sample.isMicrosleep ? 'critical' : 'warning',
            metric: sample.isMicrosleep ? 'Microsleep Event' : 'Drowsiness Score',
            observedValue: sample.drowsinessScore,
            thresholdValue: settings.drowsinessThreshold,
            message: `Live edge stream breach on ${selectedNode.activeModel}: EAR=${sample.earFiltered}, PERCLOS=${sample.perclos}%, Theta/Alpha=${sample.eegThetaAlphaRatio}.`,
            acknowledged: false,
          })
        );
      }
    },
    [dispatch, selectedNode, settings.autoAlertOnStream, settings.drowsinessThreshold]
  );

  useTimeSeriesStream({
    enabled: isStreaming && status === 'succeeded',
    node: selectedNode,
    scenario,
    lastSample,
    intervalMs: 1000,
    onSample: handleStreamSample,
  });

  const handleRefreshSeries = useCallback(() => {
    if (!selectedNode) return;
    void dispatch(
      fetchTelemetryAsync({
        nodeId: selectedNode.id,
        windowSec: Math.max(40, settings.windowSizeSec),
        scenario,
      })
    );
  }, [dispatch, selectedNode, settings.windowSizeSec, scenario]);

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      if (lockedNodeId) {
        navigate(`/nodes/${nodeId}/telemetry`);
      } else {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.set('node', nodeId);
            return next;
          },
          { replace: true }
        );
      }
      void dispatch(
        fetchTelemetryAsync({
          nodeId,
          windowSec: Math.max(40, settings.windowSizeSec),
          scenario,
        })
      );
    },
    [dispatch, lockedNodeId, navigate, setSearchParams, settings.windowSizeSec, scenario]
  );

  const handleChangeScenario = useCallback(
    (nextScenario: StreamScenario) => {
      dispatch(setStreamScenario(nextScenario));
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('scenario', nextScenario);
          return next;
        },
        { replace: true }
      );
      if (selectedNode) {
        void dispatch(
          fetchTelemetryAsync({
            nodeId: selectedNode.id,
            windowSec: Math.max(40, settings.windowSizeSec),
            scenario: nextScenario,
          })
        );
      }
    },
    [dispatch, setSearchParams, selectedNode, settings.windowSizeSec]
  );

  const handleToggleStream = useCallback(() => {
    dispatch(toggleLiveStream());
  }, [dispatch]);

  const handleSelectChannelTab = useCallback(
    (tab: TelemetryChannelTab) => {
      dispatch(setChannelTab(tab));
    },
    [dispatch]
  );

  const handleNavigateToSettings = useCallback(() => {
    if (canManageSettings) {
      navigate('/admin/settings');
    } else {
      navigate('/unauthorized', {
        state: {
          from: { pathname: '/admin/settings' },
          requiredRoles: ['admin'],
          requiredPermission: 'settings:manage',
        },
      });
    }
  }, [navigate, canManageSettings]);

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={samples.length > 0}
      onRetry={handleRefreshSeries}
      loadingLabel="Fetching multi-channel edge time-series..."
    >
      <TelemetryPresenter
        nodes={nodes}
        selectedNode={selectedNode}
        metrics={metrics}
        settings={settings}
        scenario={scenario}
        isStreaming={isStreaming}
        activeChannelTab={activeChannelTab}
        onSelectNode={handleSelectNode}
        onChangeScenario={handleChangeScenario}
        onToggleStream={handleToggleStream}
        onRefreshSeries={handleRefreshSeries}
        onSelectChannelTab={handleSelectChannelTab}
        onNavigateToSettings={handleNavigateToSettings}
      />
    </AsyncStateBoundary>
  );
};

export default TelemetryContainer;
