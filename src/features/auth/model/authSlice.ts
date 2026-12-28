import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  AccessAuditEvent,
  AsyncStatus,
  createResearcherProfile,
  ResearcherProfile,
  ResearcherRole,
  ThunkApiConfig,
  UserRole,
} from '@/shared';

export interface AuthState {
  profile: ResearcherProfile;
  status: AsyncStatus;
  error: string | null;
  auditLog: AccessAuditEvent[];
}

const initialState: AuthState = {
  profile: createResearcherProfile('Lead ML Researcher'),
  status: 'succeeded',
  error: null,
  auditLog: [],
};

export const loginResearcherAsync = createAsyncThunk<
  ResearcherProfile,
  ResearcherRole,
  ThunkApiConfig
>('auth/loginResearcher', async (role, { extra, rejectWithValue }) => {
  try {
    return await extra.api.loginResearcher(role);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Authentication failed');
  }
});

export const updateProfileAsync = createAsyncThunk<
  ResearcherProfile,
  Partial<ResearcherProfile>,
  ThunkApiConfig
>('auth/updateProfile', async (patch, { extra, rejectWithValue }) => {
  try {
    return await extra.api.updateProfile(patch);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Profile update failed');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logoutResearcher(state) {
      state.profile = { ...state.profile, isAuthenticated: false };
      state.status = 'idle';
      state.error = null;
    },
    switchRoleInstant(state, action: PayloadAction<ResearcherRole>) {
      const next = createResearcherProfile(action.payload);
      state.profile = next;
      state.status = 'succeeded';
      state.error = null;
      state.auditLog = [
        {
          id: `AUD-${Date.now()}-${state.auditLog.length}`,
          timestamp: new Date().toISOString(),
          userName: next.name,
          role: next.accessLevel,
          path: 'role-switch',
          outcome: 'allowed',
          reason: `Switched active session role to ${next.accessLevel.toUpperCase()} (${next.role})`,
        },
        ...state.auditLog.slice(0, 29),
      ];
    },
    recordAccessEvent(
      state,
      action: PayloadAction<{
        path: string;
        outcome: 'allowed' | 'denied';
        reason: string;
        role?: UserRole;
      }>
    ) {
      const event: AccessAuditEvent = {
        id: `AUD-${Date.now()}-${state.auditLog.length}`,
        timestamp: new Date().toISOString(),
        userName: state.profile.name,
        role: action.payload.role ?? state.profile.accessLevel,
        path: action.payload.path,
        outcome: action.payload.outcome,
        reason: action.payload.reason,
      };
      // Avoid noisy duplicate consecutive entries for the same path & outcome
      const head = state.auditLog[0];
      if (
        head &&
        head.path === event.path &&
        head.outcome === event.outcome &&
        head.role === event.role &&
        head.reason === event.reason
      ) {
        return;
      }
      state.auditLog = [event, ...state.auditLog.slice(0, 29)];
    },
    clearAuditLog(state) {
      state.auditLog = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginResearcherAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginResearcherAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.profile = action.payload;
        state.auditLog = [
          {
            id: `AUD-${Date.now()}-${state.auditLog.length}`,
            timestamp: new Date().toISOString(),
            userName: action.payload.name,
            role: action.payload.accessLevel,
            path: '/login',
            outcome: 'allowed',
            reason: `Authenticated as ${action.payload.accessLevel.toUpperCase()} (${action.payload.role})`,
          },
          ...state.auditLog.slice(0, 29),
        ];
      })
      .addCase(loginResearcherAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Login request failed';
      })
      .addCase(updateProfileAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(updateProfileAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.profile = action.payload;
      })
      .addCase(updateProfileAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Profile update failed';
      });
  },
});

export const { logoutResearcher, switchRoleInstant, recordAccessEvent, clearAuditLog } =
  authSlice.actions;
export const authReducer = authSlice.reducer;
