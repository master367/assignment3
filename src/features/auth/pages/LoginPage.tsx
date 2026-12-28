import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { ResearcherRole } from '@/shared';
import { AuthLoginPresenter } from '../components/AuthLoginPresenter';
import { loginResearcherAsync } from '../model/authSlice';

interface LocationState {
  from?: {
    pathname: string;
    search?: string;
    hash?: string;
  };
}

export const LoginPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { status, error } = useAppSelector((state) => state.auth);

  const state = location.state as LocationState | null;
  const from = state?.from;
  const redirectTarget = from
    ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
    : '/dashboard';

  const handleLogin = async (role: ResearcherRole) => {
    try {
      await dispatch(loginResearcherAsync(role)).unwrap();
      navigate(redirectTarget, { replace: true });
    } catch {
      // Displayed by AuthLoginPresenter via auth slice error state
    }
  };

  return (
    <AuthLoginPresenter
      status={status}
      error={error}
      redirectFrom={from ? redirectTarget : undefined}
      onLogin={(role) => {
        void handleLogin(role);
      }}
    />
  );
};

export default LoginPage;
