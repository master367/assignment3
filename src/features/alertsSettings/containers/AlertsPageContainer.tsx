import React, { useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { AsyncStateBoundary } from '@/shared';
import { AlertFilter, AlertsListPresenter } from '../components/AlertsListPresenter';
import {
  acknowledgeAlertAsync,
  acknowledgeAllAlertsAsync,
  fetchAlertsAndSettingsAsync,
  selectUnreadAlertsCount,
} from '../model/alertsSettingsSlice';

const VALID_FILTERS: AlertFilter[] = ['all', 'unread', 'critical', 'warning', 'info'];

export const AlertsPageContainer: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { alerts, status, error } = useAppSelector((state) => state.alertsSettings);
  const unreadCount = useAppSelector(selectUnreadAlertsCount);

  const rawFilter = searchParams.get('filter') as AlertFilter | null;
  const activeFilter: AlertFilter =
    rawFilter && VALID_FILTERS.includes(rawFilter) ? rawFilter : 'all';

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchAlertsAndSettingsAsync());
    }
  }, [status, dispatch]);

  const handleRetry = useCallback(() => {
    void dispatch(fetchAlertsAndSettingsAsync());
  }, [dispatch]);

  const handleFilterChange = useCallback(
    (next: AlertFilter) => {
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === 'all') updated.delete('filter');
          else updated.set('filter', next);
          return updated;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleAcknowledge = useCallback(
    (alertId: string) => {
      void dispatch(acknowledgeAlertAsync(alertId));
    },
    [dispatch]
  );

  const handleAcknowledgeAll = useCallback(() => {
    void dispatch(acknowledgeAllAlertsAsync());
  }, [dispatch]);

  const handleInspectNode = useCallback(
    (nodeId: string) => {
      navigate(`/nodes/${nodeId}/telemetry`);
    },
    [navigate]
  );

  return (
    <div className="stack-lg" data-testid="alerts-page">
      <div className="section-toolbar reveal-1">
        <div>
          <div className="accent-line" />
          <h1 className="page-heading">Alerts Center</h1>
          <p className="page-subheading">
            Protected operational module · Accessible to Manager &amp; Administrator roles
          </p>
        </div>
      </div>

      <AsyncStateBoundary
        status={status}
        error={error}
        hasData={alerts.length > 0 || status === 'succeeded'}
        onRetry={handleRetry}
        loadingLabel="Loading drowsiness alerts..."
      >
        <AlertsListPresenter
          alerts={alerts}
          unreadCount={unreadCount}
          activeFilter={activeFilter}
          onFilterChange={handleFilterChange}
          onAcknowledge={handleAcknowledge}
          onAcknowledgeAll={handleAcknowledgeAll}
          onInspectNode={handleInspectNode}
        />
      </AsyncStateBoundary>
    </div>
  );
};

export default AlertsPageContainer;
