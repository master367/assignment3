import React, { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/layout/AppLayout';
import { ProtectedRoute } from './ProtectedRoute';

// Lazy-loaded route chunks (Task 2.5)
const LoginPage = React.lazy(() => import('@/features/auth/pages/LoginPage'));
const UnauthorizedPage = React.lazy(() => import('@/features/auth/pages/UnauthorizedPage'));
const NotFoundPage = React.lazy(() => import('./NotFoundPage'));

const DashboardContainer = React.lazy(
  () => import('@/features/dashboard/containers/DashboardContainer')
);
const LogsLayout = React.lazy(() => import('@/features/inferenceLogs/containers/LogsLayout'));
const InferenceLogsContainer = React.lazy(
  () => import('@/features/inferenceLogs/containers/InferenceLogsContainer')
);
const InferenceLogDetailContainer = React.lazy(
  () => import('@/features/inferenceLogs/containers/InferenceLogDetailContainer')
);
const TelemetryContainer = React.lazy(
  () => import('@/features/telemetry/containers/TelemetryContainer')
);
const EdgeNodesContainer = React.lazy(
  () => import('@/features/edgeNodes/containers/EdgeNodesContainer')
);
const NodeDetailLayout = React.lazy(
  () => import('@/features/edgeNodes/containers/NodeDetailLayout')
);
const NodeOverviewTab = React.lazy(
  () => import('@/features/edgeNodes/containers/NodeOverviewTab')
);
const NodeTelemetryTab = React.lazy(
  () => import('@/features/edgeNodes/containers/NodeTelemetryTab')
);
const NodeLogsTab = React.lazy(
  () => import('@/features/edgeNodes/containers/NodeLogsTab')
);
const AlertsPageContainer = React.lazy(
  () => import('@/features/alertsSettings/containers/AlertsPageContainer')
);
const AdminLayout = React.lazy(() => import('@/features/admin/containers/AdminLayout'));
const AdminSettingsContainer = React.lazy(
  () => import('@/features/admin/containers/AdminSettingsContainer')
);
const AccessControlContainer = React.lazy(
  () => import('@/features/admin/containers/AccessControlContainer')
);
const ProfilePanelContainer = React.lazy(
  () => import('@/features/auth/containers/ProfilePanelContainer')
);

const RouteLoadingFallback: React.FC = () => (
  <div className="async-loading-banner" role="status">
    Loading route module...
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        {/* Public authentication & error routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Authenticated application shell */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/logs" replace />} />

            {/* Accessible to all authenticated roles: admin, manager, user */}
            <Route path="dashboard" element={<DashboardContainer />} />

            <Route path="logs" element={<LogsLayout />}>
              <Route index element={<InferenceLogsContainer />} />
              <Route path=":logId" element={<InferenceLogDetailContainer />} />
            </Route>

            <Route path="telemetry" element={<TelemetryContainer />} />
            <Route path="profile" element={<ProfilePanelContainer />} />

            {/* Restricted to manager & admin */}
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={['admin', 'manager']}
                  requiredPermission="nodes:view"
                />
              }
            >
              <Route path="nodes" element={<EdgeNodesContainer />} />
              <Route path="nodes/:nodeId" element={<NodeDetailLayout />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<NodeOverviewTab />} />
                <Route path="telemetry" element={<NodeTelemetryTab />} />
                <Route path="logs" element={<NodeLogsTab />} />
              </Route>
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={['admin', 'manager']}
                  requiredPermission="alerts:view"
                />
              }
            >
              <Route path="alerts" element={<AlertsPageContainer />} />
            </Route>

            {/* Restricted strictly to admin */}
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={['admin']}
                  requiredPermission="admin:access"
                />
              }
            >
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="settings" replace />} />
                <Route path="settings" element={<AdminSettingsContainer />} />
                <Route path="access" element={<AccessControlContainer />} />
              </Route>
            </Route>

            {/* Convenience alias for older links */}
            <Route path="settings" element={<Navigate to="/admin/settings" replace />} />
          </Route>
        </Route>

        {/* Catch-all 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};
