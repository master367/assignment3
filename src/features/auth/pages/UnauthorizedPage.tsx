import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, UserCog } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Badge, Permission, UserRole } from '@/shared';
import { logoutResearcher } from '../model/authSlice';
import { MODULE_ACCESS_MATRIX, ROLE_LABELS } from '../model/rbac';

interface UnauthorizedLocationState {
  from?: {
    pathname: string;
    search?: string;
  };
  requiredRoles?: UserRole[];
  requiredPermission?: Permission;
}

export const UnauthorizedPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const profile = useAppSelector((state) => state.auth.profile);

  const state = location.state as UnauthorizedLocationState | null;
  const attemptedPath = state?.from
    ? `${state.from.pathname}${state.from.search ?? ''}`
    : 'restricted module';
  const requiredRoles = state?.requiredRoles;
  const requiredPermission = state?.requiredPermission;

  const handleSwitchAccount = () => {
    dispatch(logoutResearcher());
    navigate('/login', { state: { from: state?.from }, replace: true });
  };

  return (
    <div className="status-page-shell" data-testid="unauthorized-page">
      <div className="status-page-card reveal-1">
        <div className="row-gap-sm">
          <Badge tone="danger">HTTP 403 · Access Denied</Badge>
          <span className="mono-dim">Role-Based Access Control</span>
        </div>

        <h1>
          <ShieldAlert size={22} className="inline-icon text-danger" /> Insufficient permissions
        </h1>

        <p className="page-subheading">
          Your current session does not have permission to open{' '}
          <code className="mono-accent">{attemptedPath}</code>.
        </p>

        <div className="access-denial-meta">
          <div>
            <span>Current role</span>
            <strong>
              {ROLE_LABELS[profile.accessLevel]} ({profile.accessLevel})
            </strong>
          </div>
          <div>
            <span>Required role(s)</span>
            <strong>
              {requiredRoles && requiredRoles.length > 0
                ? requiredRoles.map((r) => ROLE_LABELS[r]).join(', ')
                : 'Elevated role'}
            </strong>
          </div>
          {requiredPermission && (
            <div>
              <span>Required permission</span>
              <strong className="mono">{requiredPermission}</strong>
            </div>
          )}
        </div>

        <div className="rbac-mini-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>Route</th>
                <th>Admin</th>
                <th>Manager</th>
                <th>User</th>
              </tr>
            </thead>
            <tbody>
              {MODULE_ACCESS_MATRIX.slice(0, 6).map((row) => (
                <tr key={row.module}>
                  <td>{row.module}</td>
                  <td className="mono-dim">{row.route}</td>
                  <td>{row.allowedRoles.includes('admin') ? 'Allow' : '—'}</td>
                  <td>{row.allowedRoles.includes('manager') ? 'Allow' : '—'}</td>
                  <td>{row.allowedRoles.includes('user') ? 'Allow' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="row-gap-sm wrap-actions">
          <Link to="/dashboard" className="btn btn-primary btn-sm">
            <ArrowLeft size={13} />
            Return to Dashboard
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleSwitchAccount}
          >
            <UserCog size={13} />
            Sign in with another role
          </button>
        </div>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
