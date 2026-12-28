import { Permission, ResearcherRole, UserRole } from '@/shared';

export const USER_ROLES: UserRole[] = ['admin', 'manager', 'user'];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  manager: 'Manager',
  user: 'Regular User',
};

export const ROLE_RESEARCHER_TITLE: Record<UserRole, ResearcherRole> = {
  admin: 'Lead ML Researcher',
  manager: 'Fleet Safety Operator',
  user: 'Embedded Edge Engineer',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin:
    'Full system governance: access all modules, configure detection thresholds, simulate API faults, manage RBAC matrix, deploy OTA models, and audit logs.',
  manager:
    'Operational supervision: monitor dashboard and live telemetry, flag inference logs, manage edge devices, and acknowledge drowsiness alerts. No Admin Console access.',
  user:
    'Read-only research access: inspect dashboard KPIs, search and view inference log details, stream live telemetry, and manage personal profile. Restricted from Devices, Alerts, and Admin.',
};

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    'dashboard:view',
    'logs:view',
    'logs:flag',
    'telemetry:view',
    'nodes:view',
    'nodes:manage',
    'alerts:view',
    'alerts:acknowledge',
    'admin:access',
    'settings:manage',
    'rbac:manage',
  ],
  manager: [
    'dashboard:view',
    'logs:view',
    'logs:flag',
    'telemetry:view',
    'nodes:view',
    'nodes:manage',
    'alerts:view',
    'alerts:acknowledge',
  ],
  user: ['dashboard:view', 'logs:view', 'telemetry:view'],
};

export interface ModuleAccessRule {
  module: string;
  route: string;
  permission: Permission;
  allowedRoles: UserRole[];
  description: string;
}

export const MODULE_ACCESS_MATRIX: ModuleAccessRule[] = [
  {
    module: 'Dashboard',
    route: '/dashboard',
    permission: 'dashboard:view',
    allowedRoles: ['admin', 'manager', 'user'],
    description: 'Fleet KPIs, 24h drowsiness trend, and edge model benchmarks.',
  },
  {
    module: 'Inference Logs (Search & Detail)',
    route: '/logs, /logs/:logId',
    permission: 'logs:view',
    allowedRoles: ['admin', 'manager', 'user'],
    description: 'Reactive search, query-string filtering, and per-record physiological view.',
  },
  {
    module: 'Inference Log Flagging',
    route: '/logs (Action)',
    permission: 'logs:flag',
    allowedRoles: ['admin', 'manager'],
    description: 'Flag or clear records for researcher verification.',
  },
  {
    module: 'Live Telemetry',
    route: '/telemetry',
    permission: 'telemetry:view',
    allowedRoles: ['admin', 'manager', 'user'],
    description: 'Real-time 1 Hz simulated EAR/PERCLOS/EEG signal streaming.',
  },
  {
    module: 'Edge Nodes & Nested Tabs',
    route: '/nodes, /nodes/:nodeId/*',
    permission: 'nodes:view',
    allowedRoles: ['admin', 'manager'],
    description: 'Hardware fleet list and nested overview/telemetry/logs workspace.',
  },
  {
    module: 'Device Management (OTA / Add / Calibrate)',
    route: '/nodes (Actions)',
    permission: 'nodes:manage',
    allowedRoles: ['admin', 'manager'],
    description: 'Deploy quantized models, calibrate baselines, and register edge devices.',
  },
  {
    module: 'Alerts Center',
    route: '/alerts',
    permission: 'alerts:view',
    allowedRoles: ['admin', 'manager'],
    description: 'Query-filtered drowsiness alert stream and acknowledgment workflow.',
  },
  {
    module: 'Detection Settings & API Fault Simulator',
    route: '/admin/settings',
    permission: 'settings:manage',
    allowedRoles: ['admin'],
    description: 'Modify global detection thresholds and HTTP 503/latency simulation.',
  },
  {
    module: 'Access Control & Audit Log',
    route: '/admin/access',
    permission: 'rbac:manage',
    allowedRoles: ['admin'],
    description: 'RBAC permission matrix, route-guard test links, and access audit log.',
  },
];

export function getRoleByResearcherTitle(title: ResearcherRole): UserRole {
  if (title === 'Lead ML Researcher') return 'admin';
  if (title === 'Fleet Safety Operator') return 'manager';
  return 'user';
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyRole(role: UserRole, allowedRoles: UserRole[]): boolean {
  return allowedRoles.includes(role);
}
