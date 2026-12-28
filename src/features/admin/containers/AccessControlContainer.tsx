import React from 'react';
import { CheckCircle2, ShieldOff, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { clearAuditLog, switchRoleInstant } from '@/features/auth/model/authSlice';
import {
  MODULE_ACCESS_MATRIX,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  ROLE_RESEARCHER_TITLE,
  USER_ROLES,
} from '@/features/auth/model/rbac';
import { Badge, Panel, UserRole } from '@/shared';

export const AccessControlContainer: React.FC = () => {
  const dispatch = useAppDispatch();
  const { profile, auditLog } = useAppSelector((state) => state.auth);

  const handleTestRole = (role: UserRole) => {
    dispatch(switchRoleInstant(ROLE_RESEARCHER_TITLE[role]));
  };

  return (
    <div className="stack-lg" data-testid="admin-access-page">
      <div className="metrics-grid">
        {USER_ROLES.map((role) => {
          const active = profile.accessLevel === role;
          return (
            <Panel
              key={role}
              title={ROLE_LABELS[role]}
              subtitle={ROLE_RESEARCHER_TITLE[role]}
              actions={active ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">{role}</Badge>}
            >
              <p className="page-subheading">{ROLE_DESCRIPTIONS[role]}</p>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={active}
                  onClick={() => handleTestRole(role)}
                >
                  Test route guards as {ROLE_LABELS[role]}
                </button>
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel
        title="Role & Permission Matrix"
        subtitle="Declarative policy enforced by <ProtectedRoute> guards and UI action checks"
      >
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>Route</th>
                <th>Permission Key</th>
                <th>Administrator</th>
                <th>Manager</th>
                <th>Regular User</th>
              </tr>
            </thead>
            <tbody>
              {MODULE_ACCESS_MATRIX.map((row) => (
                <tr key={row.module}>
                  <td>
                    <strong>{row.module}</strong>
                  </td>
                  <td className="mono-dim">{row.route}</td>
                  <td>
                    <code className="permission-chip">{row.permission}</code>
                  </td>
                  {USER_ROLES.map((role) => {
                    const allowed = row.allowedRoles.includes(role);
                    return (
                      <td key={role}>
                        {allowed ? (
                          <Badge tone="success">
                            <CheckCircle2 size={11} /> Allow
                          </Badge>
                        ) : (
                          <Badge tone="danger">
                            <ShieldOff size={11} /> Deny
                          </Badge>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Route Guard Access Audit Log"
        subtitle="Live trace of allowed authentications, role switches, and denied guard redirects"
        actions={
          auditLog.length > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => dispatch(clearAuditLog())}
            >
              <Trash2 size={13} /> Clear log
            </button>
          ) : undefined
        }
      >
        {auditLog.length === 0 ? (
          <div className="empty-state">
            No guard events recorded yet. Switch roles or visit a restricted URL to populate the
            audit log.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>User / Role</th>
                  <th>Target Path</th>
                  <th>Outcome</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.map((ev) => (
                  <tr key={ev.id}>
                    <td className="mono-dim">
                      {new Date(ev.timestamp).toLocaleTimeString('en-GB', { hour12: false })}
                    </td>
                    <td>
                      {ev.userName} ({ROLE_LABELS[ev.role]})
                    </td>
                    <td className="mono">{ev.path}</td>
                    <td>
                      <Badge tone={ev.outcome === 'allowed' ? 'success' : 'danger'}>
                        {ev.outcome}
                      </Badge>
                    </td>
                    <td>{ev.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default AccessControlContainer;
