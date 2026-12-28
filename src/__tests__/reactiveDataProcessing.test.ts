import { describe, expect, it, vi } from 'vitest';
import { createAppStore } from '@/app/store';
import {
  fetchInferenceLogByIdAsync,
  searchInferenceLogsAsync,
  toggleLogFlagAsync,
} from '@/features/inferenceLogs/model/inferenceLogsSlice';
import { EdgeApiService, InferenceLogQuery } from '@/shared';

const BASE_QUERY: InferenceLogQuery = {
  q: '',
  status: 'all',
  model: 'all',
  nodeId: 'all',
  sortField: 'sequence',
  sortDirection: 'desc',
};

describe('Task 1: Reactive Data Processing, Race Conditions & Deduplication', () => {
  it('manages loading -> succeeded -> failed (503) -> retry recovery cleanly', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 10, simulateError: false });
    const store = createAppStore(api);

    expect(store.getState().inferenceLogs.status).toBe('idle');

    const pending = store.dispatch(searchInferenceLogsAsync(BASE_QUERY));
    expect(store.getState().inferenceLogs.status).toBe('loading');
    await pending;

    let state = store.getState().inferenceLogs;
    expect(state.status).toBe('succeeded');
    expect(state.totalCount).toBe(3000);
    expect(state.records).toHaveLength(3000);
    expect(state.requestStats.completed).toBe(1);

    // Trigger HTTP 503 failure for a fresh query
    api.setSimulationConfig({ simulateError: true });
    await store.dispatch(searchInferenceLogsAsync({ ...BASE_QUERY, q: 'Jetson' }));
    state = store.getState().inferenceLogs;
    expect(state.status).toBe('failed');
    expect(state.error).toContain('HTTP 503');
    expect(state.requestStats.failed).toBe(1);

    // Recover on retry
    api.setSimulationConfig({ simulateError: false });
    await store.dispatch(searchInferenceLogsAsync({ ...BASE_QUERY, q: 'Jetson' }));
    state = store.getState().inferenceLogs;
    expect(state.status).toBe('succeeded');
    expect(state.error).toBeNull();
    expect(state.records.length).toBeGreaterThan(0);
    expect(state.records.every((r) => r.nodeName.includes('Jetson'))).toBe(true);
  });

  it('prevents race conditions by aborting superseded in-flight requests', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 120, simulateError: false });
    const store = createAppStore(api);

    // Fire slow request A ("Coral"), then immediately supersede with request B ("LOG-0042")
    const reqA = store.dispatch(searchInferenceLogsAsync({ ...BASE_QUERY, q: 'Coral' }));
    reqA.abort();
    const reqB = store.dispatch(searchInferenceLogsAsync({ ...BASE_QUERY, q: 'LOG-0042' }));

    await Promise.allSettled([reqA, reqB]);

    const state = store.getState().inferenceLogs;
    expect(state.status).toBe('succeeded');
    expect(state.error).toBeNull();
    expect(state.requestStats.aborted).toBe(1);
    expect(state.requestStats.completed).toBe(1);
    expect(state.records).toHaveLength(1);
    expect(state.records[0].id).toBe('LOG-0042');
  });

  it('deduplicates redundant identical queries via cache and bypasses cache when force=true', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 5, simulateError: false });
    const spy = vi.spyOn(api, 'searchInferenceLogs');
    const store = createAppStore(api);

    const query: InferenceLogQuery = { ...BASE_QUERY, status: 'critical' };

    await store.dispatch(searchInferenceLogsAsync(query));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(store.getState().inferenceLogs.requestStats.deduplicated).toBe(0);

    // Same query again -> served from cache without calling API
    await store.dispatch(searchInferenceLogsAsync(query));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(store.getState().inferenceLogs.requestStats.deduplicated).toBe(1);

    // Forced refresh -> bypasses cache and calls API again
    await store.dispatch(searchInferenceLogsAsync({ ...query, force: true }));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(store.getState().inferenceLogs.requestStats.completed).toBe(2);
  });

  it('invalidates cached query results when a record flag is toggled server-side', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 5, simulateError: false });
    const store = createAppStore(api);

    const query: InferenceLogQuery = { ...BASE_QUERY, q: 'LOG-0042' };
    await store.dispatch(searchInferenceLogsAsync(query));
    const initialFlag = store.getState().inferenceLogs.records[0].flagged;
    expect(Object.keys(store.getState().inferenceLogs.cache)).toHaveLength(1);

    await store.dispatch(toggleLogFlagAsync('LOG-0042'));
    expect(store.getState().inferenceLogs.records[0].flagged).toBe(!initialFlag);
    expect(Object.keys(store.getState().inferenceLogs.cache)).toHaveLength(0);
  });

  it('loads single record detail by :logId and reports 404 for unknown IDs', async () => {
    const api = new EdgeApiService();
    api.setSimulationConfig({ latencyMs: 5, simulateError: false });
    const store = createAppStore(api);

    await store.dispatch(fetchInferenceLogByIdAsync('LOG-0042'));
    expect(store.getState().inferenceLogs.selectedLogStatus).toBe('succeeded');
    expect(store.getState().inferenceLogs.selectedLog?.id).toBe('LOG-0042');

    await store.dispatch(fetchInferenceLogByIdAsync('LOG-DOES-NOT-EXIST'));
    expect(store.getState().inferenceLogs.selectedLogStatus).toBe('failed');
    expect(store.getState().inferenceLogs.selectedLogError).toContain('404');
  });
});
