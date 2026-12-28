import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  AsyncStatus,
  InferenceLogQuery,
  InferenceLogRecord,
  InferenceLogSearchResult,
  serializeInferenceLogQuery,
  ThunkApiConfig,
} from '@/shared';

export interface RequestStats {
  totalDispatched: number;
  completed: number;
  aborted: number;
  deduplicated: number;
  failed: number;
  lastLatencyMs: number;
}

export interface InferenceLogsState {
  records: InferenceLogRecord[];
  totalCount: number;
  matchedCount: number;
  flaggedCount: number;
  criticalCount: number;
  microsleepCount: number;
  meanDrowsinessScore: number;
  p95LatencyMs: number;
  status: AsyncStatus;
  error: string | null;
  activeRequestId: string | null;
  lastQueryKey: string | null;
  cache: Record<string, InferenceLogSearchResult>;
  requestStats: RequestStats;
  selectedLog: InferenceLogRecord | null;
  selectedLogStatus: AsyncStatus;
  selectedLogError: string | null;
}

const initialState: InferenceLogsState = {
  records: [],
  totalCount: 0,
  matchedCount: 0,
  flaggedCount: 0,
  criticalCount: 0,
  microsleepCount: 0,
  meanDrowsinessScore: 0,
  p95LatencyMs: 0,
  status: 'idle',
  error: null,
  activeRequestId: null,
  lastQueryKey: null,
  cache: {},
  requestStats: {
    totalDispatched: 0,
    completed: 0,
    aborted: 0,
    deduplicated: 0,
    failed: 0,
    lastLatencyMs: 0,
  },
  selectedLog: null,
  selectedLogStatus: 'idle',
  selectedLogError: null,
};

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err && typeof err === 'object' && 'name' in err) {
    return (err as { name?: string }).name === 'AbortError';
  }
  return false;
}

export const fetchInferenceLogsAsync = createAsyncThunk<
  InferenceLogRecord[],
  void,
  ThunkApiConfig
>('inferenceLogs/fetchAll', async (_, { extra, signal, rejectWithValue }) => {
  try {
    return await extra.api.fetchInferenceLogs(signal);
  } catch (err) {
    if (isAbortError(err, signal)) throw err;
    return rejectWithValue(
      err instanceof Error ? err.message : 'Failed to load inference logs'
    );
  }
});

export const searchInferenceLogsAsync = createAsyncThunk<
  InferenceLogSearchResult,
  InferenceLogQuery,
  ThunkApiConfig
>('inferenceLogs/search', async (query, { extra, getState, signal, rejectWithValue }) => {
  const queryKey = serializeInferenceLogQuery(query);
  const state = getState() as { inferenceLogs: InferenceLogsState };
  const cached = state.inferenceLogs.cache[queryKey];

  if (!query.force && cached) {
    return {
      ...cached,
      fromCache: true,
      latencyMs: 0,
      fetchedAt: new Date().toISOString(),
    };
  }

  try {
    return await extra.api.searchInferenceLogs(query, signal);
  } catch (err) {
    if (isAbortError(err, signal)) {
      // Rethrow so Redux Toolkit sets action.meta.aborted = true
      throw err;
    }
    return rejectWithValue(
      err instanceof Error ? err.message : 'Failed to search inference logs'
    );
  }
});

export const fetchInferenceLogByIdAsync = createAsyncThunk<
  InferenceLogRecord,
  string,
  ThunkApiConfig
>('inferenceLogs/fetchById', async (logId, { extra, signal, rejectWithValue }) => {
  try {
    return await extra.api.fetchInferenceLogById(logId, signal);
  } catch (err) {
    if (isAbortError(err, signal)) throw err;
    return rejectWithValue(
      err instanceof Error ? err.message : `Failed to load inference log ${logId}`
    );
  }
});

export const toggleLogFlagAsync = createAsyncThunk<
  InferenceLogRecord,
  string,
  ThunkApiConfig
>('inferenceLogs/toggleFlagAsync', async (recordId, { extra, signal, rejectWithValue }) => {
  try {
    return await extra.api.toggleInferenceLogFlag(recordId, signal);
  } catch (err) {
    if (isAbortError(err, signal)) throw err;
    return rejectWithValue(
      err instanceof Error ? err.message : 'Failed to toggle record flag'
    );
  }
});

export const clearAllFlagsAsync = createAsyncThunk<void, void, ThunkApiConfig>(
  'inferenceLogs/clearAllFlagsAsync',
  async (_, { extra, signal, rejectWithValue }) => {
    try {
      await extra.api.clearAllInferenceLogFlags(signal);
    } catch (err) {
      if (isAbortError(err, signal)) throw err;
      return rejectWithValue(
        err instanceof Error ? err.message : 'Failed to clear record flags'
      );
    }
  }
);

function applyFlagUpdate(state: InferenceLogsState, updated: InferenceLogRecord) {
  const idx = state.records.findIndex((r) => r.id === updated.id);
  if (idx !== -1) {
    const prevFlagged = state.records[idx].flagged;
    state.records[idx] = updated;
    if (prevFlagged !== updated.flagged) {
      state.flaggedCount = Math.max(0, state.flaggedCount + (updated.flagged ? 1 : -1));
    }
  }
  if (state.selectedLog && state.selectedLog.id === updated.id) {
    state.selectedLog = updated;
  }
  // Invalidate cached queries because a server-side record changed
  state.cache = {};
}

const inferenceLogsSlice = createSlice({
  name: 'inferenceLogs',
  initialState,
  reducers: {
    toggleLogFlag(state, action: PayloadAction<string>) {
      const target = state.records.find((r) => r.id === action.payload);
      if (target) {
        const nextFlagged = !target.flagged;
        target.flagged = nextFlagged;
        state.flaggedCount = Math.max(0, state.flaggedCount + (nextFlagged ? 1 : -1));
        if (state.selectedLog?.id === target.id) {
          state.selectedLog = { ...state.selectedLog, flagged: nextFlagged };
        }
        state.cache = {};
      }
    },
    clearAllFlags(state) {
      state.records.forEach((r) => {
        r.flagged = false;
      });
      state.flaggedCount = 0;
      if (state.selectedLog) {
        state.selectedLog = { ...state.selectedLog, flagged: false };
      }
      state.cache = {};
    },
    invalidateLogsCache(state) {
      state.cache = {};
    },
    resetRequestStats(state) {
      state.requestStats = {
        totalDispatched: 0,
        completed: 0,
        aborted: 0,
        deduplicated: 0,
        failed: 0,
        lastLatencyMs: 0,
      };
    },
  },
  extraReducers: (builder) => {
    builder
      // Legacy full-fetch thunk
      .addCase(fetchInferenceLogsAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchInferenceLogsAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.records = action.payload;
        state.totalCount = action.payload.length;
        state.matchedCount = action.payload.length;
        state.flaggedCount = action.payload.filter((r) => r.flagged).length;
        state.criticalCount = action.payload.filter((r) => r.status === 'critical').length;
        state.microsleepCount = action.payload.filter((r) => r.isMicrosleep).length;
      })
      .addCase(fetchInferenceLogsAsync.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to load inference logs';
      })
      // Reactive query-driven search thunk with abort + cache + stale-response guard
      .addCase(searchInferenceLogsAsync.pending, (state, action) => {
        state.activeRequestId = action.meta.requestId;
        state.status = 'loading';
        state.error = null;
        state.requestStats.totalDispatched += 1;
      })
      .addCase(searchInferenceLogsAsync.fulfilled, (state, action) => {
        // Guard against race conditions where a slower older response arrives late
        if (state.activeRequestId !== action.meta.requestId) {
          return;
        }
        const payload = action.payload;
        state.status = 'succeeded';
        state.error = null;
        state.records = payload.records;
        state.totalCount = payload.totalCount;
        state.matchedCount = payload.matchedCount;
        state.flaggedCount = payload.flaggedCount;
        state.criticalCount = payload.criticalCount;
        state.microsleepCount = payload.microsleepCount;
        state.meanDrowsinessScore = payload.meanDrowsinessScore;
        state.p95LatencyMs = payload.p95LatencyMs;
        state.lastQueryKey = payload.queryKey;
        state.requestStats.lastLatencyMs = payload.latencyMs;

        if (payload.fromCache) {
          state.requestStats.deduplicated += 1;
        } else {
          state.requestStats.completed += 1;
          // Bound cache size to keep memory footprint lean (max 16 distinct queries)
          const cacheKeys = Object.keys(state.cache);
          if (cacheKeys.length >= 16) {
            delete state.cache[cacheKeys[0]];
          }
          state.cache[payload.queryKey] = { ...payload, fromCache: false };
        }
      })
      .addCase(searchInferenceLogsAsync.rejected, (state, action) => {
        if (action.meta.aborted) {
          state.requestStats.aborted += 1;
          // Do not overwrite loading/succeeded state when superseded by a newer query
          return;
        }
        if (state.activeRequestId !== action.meta.requestId) {
          return;
        }
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to search inference logs';
        state.requestStats.failed += 1;
      })
      // Detail view thunk (/logs/:logId)
      .addCase(fetchInferenceLogByIdAsync.pending, (state) => {
        state.selectedLogStatus = 'loading';
        state.selectedLogError = null;
      })
      .addCase(fetchInferenceLogByIdAsync.fulfilled, (state, action) => {
        state.selectedLogStatus = 'succeeded';
        state.selectedLog = action.payload;
      })
      .addCase(fetchInferenceLogByIdAsync.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.selectedLogStatus = 'failed';
        state.selectedLogError = action.payload ?? 'Inference log not found';
      })
      // Server-backed flag mutations
      .addCase(toggleLogFlagAsync.fulfilled, (state, action) => {
        applyFlagUpdate(state, action.payload);
      })
      .addCase(clearAllFlagsAsync.fulfilled, (state) => {
        state.records.forEach((r) => {
          r.flagged = false;
        });
        state.flaggedCount = 0;
        if (state.selectedLog) {
          state.selectedLog = { ...state.selectedLog, flagged: false };
        }
        state.cache = {};
      });
  },
});

export const {
  toggleLogFlag,
  clearAllFlags,
  invalidateLogsCache,
  resetRequestStats,
} = inferenceLogsSlice.actions;
export const inferenceLogsReducer = inferenceLogsSlice.reducer;
