import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  ChevronRight,
  Cpu,
  Database,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Moon,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useServices } from '@/app/providers/ServiceContext';
import { setApiSimulationLocal, selectUnreadAlertsCount } from '@/features/alertsSettings/model/alertsSettingsSlice';
import { logoutResearcher, switchRoleInstant } from '@/features/auth/model/authSlice';
import {
  hasPermission,
  ROLE_LABELS,
  ROLE_RESEARCHER_TITLE,
  USER_ROLES,
} from '@/features/auth/model/rbac';
import { Permission, UserRole } from '@/shared';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
  { to: '/logs', label: 'Inference Logs', icon: Database, permission: 'logs:view' },
  { to: '/telemetry', label: 'Telemetry', icon: Activity, permission: 'telemetry:view' },
  { to: '/nodes', label: 'Devices', icon: Cpu, permission: 'nodes:view' },
  { to: '/alerts', label: 'Alerts', icon: Bell, permission: 'alerts:view' },
  { to: '/admin', label: 'Admin', icon: Shield, permission: 'admin:access' },
  { to: '/profile', label: 'Profile', icon: User },
];

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  logs: 'Inference Logs',
  telemetry: 'Telemetry',
  nodes: 'Devices',
  overview: 'Overview',
  alerts: 'Alerts',
  admin: 'Admin Console',
  settings: 'Detection Settings',
  access: 'Access Control',
  profile: 'Profile',
};

export const AppLayout: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { api } = useServices();

  const unreadAlertsCount = useAppSelector(selectUnreadAlertsCount);
  const profile = useAppSelector((state) => state.auth.profile);
  const apiSimulation = useAppSelector((state) => state.alertsSettings.apiSimulation);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !item.permission || hasPermission(profile.accessLevel, item.permission)
      ),
    [profile.accessLevel]
  );

  const canSimulateFault = hasPermission(profile.accessLevel, 'settings:manage');

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    return parts.map((part, idx) => ({
      label: SEGMENT_LABELS[part] ?? part,
      to: `/${parts.slice(0, idx + 1).join('/')}`,
      isLast: idx === parts.length - 1,
    }));
  }, [location.pathname]);

  const handleToggleApiError = () => {
    const updated = api.setSimulationConfig({
      simulateError: !apiSimulation.simulateError,
    });
    dispatch(setApiSimulationLocal(updated));
  };

  const handleQuickRoleSwitch = (nextRole: UserRole) => {
    dispatch(switchRoleInstant(ROLE_RESEARCHER_TITLE[nextRole]));
  };

  const handleLogout = () => {
    dispatch(logoutResearcher());
    navigate('/login', { replace: true });
  };

  return (
    <>
      <div className="top-cobalt-bar" aria-hidden="true" />
      <div className="app-shell">
        <header className="masthead">
          <div className="masthead-inner">
            <Link to="/dashboard" className="brand-mark-btn">
              <span className="brand-dot" aria-hidden="true" />
              <span>EdgeDrowse</span>
            </Link>

            <nav className="pill-nav" aria-label="Main Navigation">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `pill-nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                    {item.to === '/alerts' && unreadAlertsCount > 0 && (
                      <span className="nav-badge">{unreadAlertsCount}</span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div className="masthead-actions">
              <label className="role-switcher-wrap" title="Switch active RBAC role">
                <select
                  aria-label="Active role switcher"
                  data-testid="role-switcher"
                  className={`role-switcher-select role-${profile.accessLevel}`}
                  value={profile.accessLevel}
                  onChange={(e) => handleQuickRoleSwitch(e.target.value as UserRole)}
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="topbar-btn"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                title="Switch theme"
              >
                {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
              </button>

              {canSimulateFault && (
                <button
                  type="button"
                  className={`topbar-btn ${apiSimulation.simulateError ? 'fault' : 'nominal'}`}
                  onClick={handleToggleApiError}
                  title="Toggle simulated 503 API error"
                >
                  <span
                    className={`status-dot ${apiSimulation.simulateError ? 'fault' : 'ok'}`}
                    aria-hidden="true"
                  />
                  <span>{apiSimulation.simulateError ? '503 On' : 'API OK'}</span>
                </button>
              )}

              <button
                type="button"
                className="topbar-btn"
                onClick={handleLogout}
                title={`Sign out (${profile.name})`}
              >
                <LogOut size={13} />
              </button>
            </div>
          </div>

          {breadcrumbs.length > 0 && (
            <div className="breadcrumb-bar" aria-label="Breadcrumb">
              <div className="breadcrumb-bar-inner">
                <Link to="/dashboard" className="breadcrumb-link">
                  Home
                </Link>
                {breadcrumbs.map((crumb) => (
                  <React.Fragment key={crumb.to}>
                    <ChevronRight size={12} className="breadcrumb-sep" />
                    {crumb.isLast ? (
                      <span className="breadcrumb-current">{crumb.label}</span>
                    ) : (
                      <Link to={crumb.to} className="breadcrumb-link">
                        {crumb.label}
                      </Link>
                    )}
                  </React.Fragment>
                ))}
                {location.search && (
                  <span className="breadcrumb-query mono-dim">{location.search}</span>
                )}
              </div>
            </div>
          )}
        </header>

        <main className="content-area">
          <Outlet />
        </main>
      </div>
    </>
  );
};
