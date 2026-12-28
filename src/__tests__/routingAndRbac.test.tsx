import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ServiceProvider } from '@/app/providers/ServiceContext';
import { AppRoutes } from '@/app/router/AppRouter';
import { createAppStore } from '@/app/store';
import { logoutResearcher, switchRoleInstant } from '@/features/auth/model/authSlice';
import { ROLE_RESEARCHER_TITLE } from '@/features/auth/model/rbac';
import { EdgeApiService, UserRole } from '@/shared';

function renderAtRoute(
  initialEntry: string,
  options?: { authenticated?: boolean; role?: UserRole }
) {
  const api = new EdgeApiService();
  api.setSimulationConfig({ latencyMs: 5, simulateError: false });
  const store = createAppStore(api);

  if (options?.authenticated === false) {
    store.dispatch(logoutResearcher());
  } else if (options?.role) {
    store.dispatch(switchRoleInstant(ROLE_RESEARCHER_TITLE[options.role]));
  }

  const view = render(
    <Provider store={store}>
      <ServiceProvider api={api}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutes />
        </MemoryRouter>
      </ServiceProvider>
    </Provider>
  );

  return { store, api, ...view };
}

describe('Tasks 2 & 3: Nested Routing, Navigation State & 3-Role RBAC', () => {
  it('redirects unauthenticated users from protected route to /login and restores target URL after sign-in', async () => {
    renderAtRoute('/admin/settings', { authenticated: false });

    expect(await screen.findByTestId('login-page')).toBeInTheDocument();
    expect(screen.getByText(/\/admin\/settings/)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('login-role-admin'));

    expect(await screen.findByTestId('admin-settings-page')).toBeInTheDocument();
  });

  it('denies Regular User access to Devices, Alerts, and Admin Console (HTTP 403)', async () => {
    const restricted = [
      '/nodes',
      '/nodes/EDGE-ESP32S3-03/overview',
      '/alerts',
      '/admin/settings',
      '/admin/access',
    ];

    for (const path of restricted) {
      const { unmount } = renderAtRoute(path, { role: 'user' });
      expect(await screen.findByTestId('unauthorized-page')).toBeInTheDocument();
      unmount();
    }
  });

  it('allows Regular User to view Inference Logs in read-only mode (no Flag button)', async () => {
    renderAtRoute('/logs?q=LOG-0042', { role: 'user' });

    expect(await screen.findByTestId('logs-loaded')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByTestId('log-row')).toHaveLength(1);
    });
    expect(screen.queryByTestId('flag-btn')).not.toBeInTheDocument();
  });

  it('allows Manager into Devices & Alerts but denies Admin Console', async () => {
    const alertsView = renderAtRoute('/alerts', { role: 'manager' });
    expect(await screen.findByTestId('alerts-page')).toBeInTheDocument();
    alertsView.unmount();

    const nodesView = renderAtRoute('/nodes/EDGE-ESP32S3-03/overview', { role: 'manager' });
    expect(await screen.findByTestId('node-detail-layout')).toBeInTheDocument();
    expect(await screen.findByTestId('node-overview-tab')).toBeInTheDocument();
    nodesView.unmount();

    const adminView = renderAtRoute('/admin/settings', { role: 'manager' });
    expect(await screen.findByTestId('unauthorized-page')).toBeInTheDocument();
    adminView.unmount();
  });

  it('allows Administrator into /admin/access and records denied guard events in the audit log', async () => {
    const { store } = renderAtRoute('/admin/access', { role: 'admin' });
    expect(await screen.findByTestId('admin-access-page')).toBeInTheDocument();
    expect(store.getState().auth.profile.accessLevel).toBe('admin');

    // Live role downgrade while on /admin/access immediately triggers ProtectedRoute -> /unauthorized
    fireEvent.change(screen.getByTestId('role-switcher'), { target: { value: 'user' } });
    expect(await screen.findByTestId('unauthorized-page')).toBeInTheDocument();

    const deniedEvents = store
      .getState()
      .auth.auditLog.filter((e) => e.outcome === 'denied');
    expect(deniedEvents.length).toBeGreaterThanOrEqual(1);
  });

  it('syncs query-string filters on /logs, opens dynamic /logs/:logId, and preserves filters on back navigation', async () => {
    renderAtRoute('/logs?q=LOG-0042', { role: 'admin' });

    expect(await screen.findByTestId('logs-loaded')).toBeInTheDocument();
    await waitFor(() => {
      const rows = screen.getAllByTestId('log-row');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toHaveTextContent('LOG-0042');
    });

    fireEvent.click(screen.getByTestId('inspect-log-btn'));

    expect(await screen.findByTestId('log-detail-page')).toBeInTheDocument();
    expect(screen.getByText(/Inference Record LOG-0042/)).toBeInTheDocument();

    const backLink = screen.getByTestId('back-to-logs-link');
    expect(backLink).toHaveAttribute('href', '/logs?q=LOG-0042');
  });

  it('renders nested Edge Node tabs (/overview -> /logs)', async () => {
    renderAtRoute('/nodes/EDGE-ESP32S3-03/overview', { role: 'admin' });

    expect(await screen.findByTestId('node-overview-tab')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Scoped Logs/i }));
    expect(await screen.findByTestId('node-logs-tab')).toBeInTheDocument();
  });

  it('renders 404 Not Found page for unknown routes', async () => {
    renderAtRoute('/non-existent-route', { role: 'admin' });
    expect(await screen.findByTestId('not-found-page')).toBeInTheDocument();
  });
});
