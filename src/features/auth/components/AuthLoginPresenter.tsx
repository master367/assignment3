import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { AsyncStatus, Badge, BadgeTone, ResearcherRole, UserRole } from '@/shared';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../model/rbac';

interface AuthLoginPresenterProps {
  status: AsyncStatus;
  error: string | null;
  redirectFrom?: string;
  onLogin: (role: ResearcherRole) => void;
}

const ROLE_CARDS: Array<{
  role: ResearcherRole;
  accessLevel: UserRole;
  tone: BadgeTone;
  modules: string;
}> = [
  {
    role: 'Lead ML Researcher',
    accessLevel: 'admin',
    tone: 'info',
    modules: 'Dashboard · Logs · Telemetry · Devices · Alerts · Admin Console',
  },
  {
    role: 'Fleet Safety Operator',
    accessLevel: 'manager',
    tone: 'warning',
    modules: 'Dashboard · Logs (Flag) · Telemetry · Devices · Alerts',
  },
  {
    role: 'Embedded Edge Engineer',
    accessLevel: 'user',
    tone: 'neutral',
    modules: 'Dashboard · Logs (Read-only) · Telemetry · Profile',
  },
];

export const AuthLoginPresenter: React.FC<AuthLoginPresenterProps> = ({
  status,
  error,
  redirectFrom,
  onLogin,
}) => {
  return (
    <div className="auth-gate-shell" data-testid="login-page">
      <div className="auth-gate-card reveal-1">
        <div className="auth-brand">
          <div className="accent-line" />
          <h1>Sign in to EdgeDrowse</h1>
          <p>Research data management console · Role-Based Access Control (3 Roles)</p>
        </div>

        {redirectFrom && (
          <div className="inline-alert inline-alert-info" role="status">
            <Lock size={14} />
            <span>
              Authentication required to open <code className="mono">{redirectFrom}</code>. Sign
              in below to resume navigation.
            </span>
          </div>
        )}

        <p className="auth-lead">Select a user role to continue:</p>

        {error && (
          <div className="inline-alert inline-alert-danger" role="alert">
            {error}
          </div>
        )}

        <div className="role-list">
          {ROLE_CARDS.map((card) => (
            <button
              key={card.role}
              type="button"
              data-testid={`login-role-${card.accessLevel}`}
              disabled={status === 'loading'}
              className="role-row-btn"
              onClick={() => onLogin(card.role)}
            >
              <div>
                <div className="row-gap-sm">
                  <strong>{ROLE_LABELS[card.accessLevel]}</strong>
                  <Badge tone={card.tone}>{card.accessLevel}</Badge>
                  <span className="mono-dim">{card.role}</span>
                </div>
                <p>{ROLE_DESCRIPTIONS[card.accessLevel]}</p>
                <p className="role-modules-hint">{card.modules}</p>
              </div>
              <ArrowRight size={15} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
