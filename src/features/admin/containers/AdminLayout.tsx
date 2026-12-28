import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { ShieldCheck, Sliders } from 'lucide-react';
import { Badge } from '@/shared';

export const AdminLayout: React.FC = () => {
  return (
    <div className="stack-lg" data-testid="admin-layout">
      <div className="section-toolbar reveal-1">
        <div>
          <div className="accent-line" />
          <div className="row-gap-sm">
            <h1 className="page-heading">Admin Console</h1>
            <Badge tone="info">Administrator Only</Badge>
          </div>
          <p className="page-subheading">
            Nested protected workspace for global thresholds, API simulation, and RBAC governance
          </p>
        </div>
      </div>

      <nav className="subtab-nav" aria-label="Admin console tabs">
        <NavLink
          to="/admin/settings"
          className={({ isActive }) => `subtab-link ${isActive ? 'active' : ''}`}
        >
          <Sliders size={14} /> Detection Settings &amp; API Sim
        </NavLink>
        <NavLink
          to="/admin/access"
          className={({ isActive }) => `subtab-link ${isActive ? 'active' : ''}`}
        >
          <ShieldCheck size={14} /> RBAC Matrix &amp; Audit Log
        </NavLink>
      </nav>

      <Outlet />
    </div>
  );
};

export default AdminLayout;
