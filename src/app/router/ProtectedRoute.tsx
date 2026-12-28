import React, { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { recordAccessEvent } from '@/features/auth/model/authSlice';
import { hasAnyRole, hasPermission, ROLE_LABELS } from '@/features/auth/model/rbac';
import { Permission, UserRole } from '@/shared';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  requiredPermission?: Permission;
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  requiredPermission,
  children,
}) => {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const profile = useAppSelector((state) => state.auth.profile);

  const isAuthenticated = profile.isAuthenticated;
  const roleAllowed = !allowedRoles || hasAnyRole(profile.accessLevel, allowedRoles);
  const permissionAllowed =
    !requiredPermission || hasPermission(profile.accessLevel, requiredPermission);
  const isAuthorized = isAuthenticated && roleAllowed && permissionAllowed;

  useEffect(() => {
    const fullPath = `${location.pathname}${location.search}`;
    if (!isAuthenticated) {
      dispatch(
        recordAccessEvent({
          path: fullPath,
          outcome: 'denied',
          reason: 'Unauthenticated request redirected to /login',
        })
      );
      return;
    }
    if (!isAuthorized) {
      const requirement = requiredPermission
        ? `permission "${requiredPermission}"`
        : `role in [${(allowedRoles ?? []).map((r) => ROLE_LABELS[r]).join(', ')}]`;
      dispatch(
        recordAccessEvent({
          path: fullPath,
          outcome: 'denied',
          reason: `Role ${ROLE_LABELS[profile.accessLevel]} lacks ${requirement}`,
        })
      );
    }
  }, [
    isAuthenticated,
    isAuthorized,
    location.pathname,
    location.search,
    profile.accessLevel,
    allowedRoles,
    requiredPermission,
    dispatch,
  ]);

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAuthorized) {
    return (
      <Navigate
        to="/unauthorized"
        state={{
          from: location,
          requiredRoles: allowedRoles,
          requiredPermission,
        }}
        replace
      />
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
