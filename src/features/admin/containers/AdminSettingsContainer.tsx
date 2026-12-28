import React, { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useServices } from '@/app/providers/ServiceContext';
import { SettingsFormPresenter } from '@/features/alertsSettings/components/SettingsFormPresenter';
import {
  fetchAlertsAndSettingsAsync,
  saveSettingsAsync,
  setApiSimulationLocal,
  updateSettingsLocal,
} from '@/features/alertsSettings/model/alertsSettingsSlice';
import {
  ApiSimulationConfig,
  AsyncStateBoundary,
  DetectionSettings,
  INITIAL_SETTINGS,
} from '@/shared';

export const AdminSettingsContainer: React.FC = () => {
  const dispatch = useAppDispatch();
  const { api } = useServices();
  const { settings, apiSimulation, status, settingsSaving, error } = useAppSelector(
    (state) => state.alertsSettings
  );

  useEffect(() => {
    if (status === 'idle') {
      void dispatch(fetchAlertsAndSettingsAsync());
    }
  }, [status, dispatch]);

  const handleRetry = useCallback(() => {
    void dispatch(fetchAlertsAndSettingsAsync());
  }, [dispatch]);

  const handleChangeSetting = useCallback(
    (patch: Partial<DetectionSettings>) => {
      dispatch(updateSettingsLocal(patch));
    },
    [dispatch]
  );

  const handlePersistSettings = useCallback(() => {
    void dispatch(saveSettingsAsync(settings));
  }, [dispatch, settings]);

  const handleResetDefaults = useCallback(() => {
    void dispatch(saveSettingsAsync(INITIAL_SETTINGS));
  }, [dispatch]);

  const handleChangeApiSimulation = useCallback(
    (patch: Partial<ApiSimulationConfig>) => {
      const updated = api.setSimulationConfig(patch);
      dispatch(setApiSimulationLocal(updated));
    },
    [api, dispatch]
  );

  return (
    <div data-testid="admin-settings-page">
      <AsyncStateBoundary
        status={status}
        error={error}
        hasData={status === 'succeeded'}
        onRetry={handleRetry}
        loadingLabel="Loading global detection settings..."
      >
        <SettingsFormPresenter
          settings={settings}
          apiSimulation={apiSimulation}
          isSaving={settingsSaving}
          isAdmin={true}
          onChangeSetting={handleChangeSetting}
          onPersistSettings={handlePersistSettings}
          onResetDefaults={handleResetDefaults}
          onChangeApiSimulation={handleChangeApiSimulation}
        />
      </AsyncStateBoundary>
    </div>
  );
};

export default AdminSettingsContainer;
