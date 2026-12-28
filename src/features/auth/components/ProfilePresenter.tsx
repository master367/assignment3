import React, { useEffect, useState } from 'react';
import { LogOut, Save } from 'lucide-react';
import {
  AsyncStateBoundary,
  AsyncStatus,
  Badge,
  BadgeTone,
  Panel,
  ResearcherProfile,
  ResearcherRole,
  UserRole,
} from '@/shared';
import {
  getRoleByResearcherTitle,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
} from '../model/rbac';

interface ProfilePresenterProps {
  profile: ResearcherProfile;
  status: AsyncStatus;
  error: string | null;
  onSaveProfile: (patch: Partial<ResearcherProfile>) => void;
  onSwitchRole: (role: ResearcherRole) => void;
  onLogout: () => void;
  onRetry: () => void;
}

const ROLES: ResearcherRole[] = [
  'Lead ML Researcher',
  'Fleet Safety Operator',
  'Embedded Edge Engineer',
];

const ROLE_TONE: Record<UserRole, BadgeTone> = {
  admin: 'info',
  manager: 'warning',
  user: 'neutral',
};

export const ProfilePresenter: React.FC<ProfilePresenterProps> = ({
  profile,
  status,
  error,
  onSaveProfile,
  onSwitchRole,
  onLogout,
  onRetry,
}) => {
  const [name, setName] = useState(profile.name);
  const [organization, setOrganization] = useState(profile.organization);
  const [thesisTrack, setThesisTrack] = useState(profile.thesisTrack);
  const [email, setEmail] = useState(profile.email);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setOrganization(profile.organization);
    setThesisTrack(profile.thesisTrack);
    setEmail(profile.email);
  }, [profile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ name, organization, thesisTrack, email });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <AsyncStateBoundary
      status={status}
      error={error}
      hasData={Boolean(profile.id)}
      onRetry={onRetry}
      loadingLabel="Saving profile..."
    >
      <div className="two-col-grid reveal-1">
        <Panel
          title="Account details"
          subtitle="Update your name, email, and team information"
          actions={
            <Badge tone={ROLE_TONE[profile.accessLevel]}>
              {ROLE_LABELS[profile.accessLevel]} · {profile.role}
            </Badge>
          }
        >
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Full name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Team / Organization</span>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Workspace notes</span>
              <textarea
                rows={3}
                value={thesisTrack}
                onChange={(e) => setThesisTrack(e.target.value)}
                required
              />
            </label>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={status === 'loading'}
              >
                <Save size={14} />
                Save changes
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>
                <LogOut size={14} />
                Sign out
              </button>
            </div>
            {savedNotice && status === 'succeeded' && (
              <div className="inline-alert inline-alert-success">Profile saved.</div>
            )}
          </form>
        </Panel>

        <Panel
          title="Role & Permissions"
          subtitle="Switch between Administrator, Manager, and Regular User sessions"
        >
          <div className="stack-md">
            <div className="identity-summary">
              <div className="identity-avatar">{profile.name.slice(0, 2).toUpperCase()}</div>
              <div>
                <strong>{profile.name}</strong>
                <p>
                  {profile.email} · {ROLE_LABELS[profile.accessLevel]}
                </p>
              </div>
            </div>

            <div className="role-switch-list">
              {ROLES.map((role) => {
                const active = profile.role === role;
                const level = getRoleByResearcherTitle(role);
                return (
                  <button
                    key={role}
                    type="button"
                    disabled={active || status === 'loading'}
                    className={`role-switch-btn ${active ? 'active' : ''}`}
                    onClick={() => onSwitchRole(role)}
                  >
                    <div>
                      <div className="row-gap-sm">
                        <strong>{ROLE_LABELS[level]}</strong>
                        <Badge tone={ROLE_TONE[level]}>{level}</Badge>
                      </div>
                      <p className="mono-dim">{role}</p>
                    </div>
                    {active && <Badge tone="success">Active</Badge>}
                  </button>
                );
              })}
            </div>

            <div className="permission-summary-box">
              <p className="page-subheading">{ROLE_DESCRIPTIONS[profile.accessLevel]}</p>
              <div className="permission-chip-list">
                {ROLE_PERMISSIONS[profile.accessLevel].map((perm) => (
                  <span key={perm} className="permission-chip">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </AsyncStateBoundary>
  );
};
