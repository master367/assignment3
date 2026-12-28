import React, { Profiler, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { hasPermission } from '@/features/auth/model/rbac';
import { fetchEdgeNodesAsync, selectEdgeNode } from '@/features/edgeNodes/model/edgeNodesSlice';
import {
  EdgeModelId,
  InferenceLogQuery,
  InferenceLogSortField,
  InferenceLogStatusFilter,
  recordProfilerRender,
  SortDirection,
} from '@/shared';
import { InferenceLogsPresenter } from '../components/InferenceLogsPresenter';
import {
  clearAllFlagsAsync,
  searchInferenceLogsAsync,
  toggleLogFlagAsync,
} from '../model/inferenceLogsSlice';

interface InferenceLogsContainerProps {
  lockedNodeId?: string;
}

const VALID_SORT_FIELDS: InferenceLogSortField[] = [
  'sequence',
  'drowsinessScore',
  'perclos',
  'inferenceLatencyMs',
  'ear',
];

export const InferenceLogsContainer: React.FC<InferenceLogsContainerProps> = ({
  lockedNodeId,
}) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { records, totalCount, status, error, requestStats } = useAppSelector(
    (state) => state.inferenceLogs
  );
  const { nodes, status: nodesStatus } = useAppSelector((state) => state.edgeNodes);
  const accessLevel = useAppSelector((state) => state.auth.profile.accessLevel);

  const canFlag = hasPermission(accessLevel, 'logs:flag');
  const canViewNodes = hasPermission(accessLevel, 'nodes:view');

  // Parse query-string parameters cleanly
  const urlQ = searchParams.get('q') ?? '';
  const urlStatus = (searchParams.get('status') ?? 'all') as InferenceLogStatusFilter;
  const urlModel = (searchParams.get('model') ?? 'all') as 'all' | EdgeModelId;
  const urlNode = lockedNodeId ?? searchParams.get('node') ?? 'all';
  const rawSort = searchParams.get('sort') as InferenceLogSortField | null;
  const urlSortField: InferenceLogSortField =
    rawSort && VALID_SORT_FIELDS.includes(rawSort) ? rawSort : 'sequence';
  const urlSortDir: SortDirection = searchParams.get('dir') === 'asc' ? 'asc' : 'desc';

  const [searchInput, setSearchInput] = useState(urlQ);
  const debounceRef = useRef<number | null>(null);

  // Keep input synced when navigating back/forward with browser history
  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  // Fetch edge nodes list once for filter dropdown
  useEffect(() => {
    if (nodesStatus === 'idle') {
      void dispatch(fetchEdgeNodesAsync());
    }
  }, [nodesStatus, dispatch]);

  // Update URL search params helper
  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([key, val]) => {
            if (!val || val === 'all') {
              next.delete(key);
            } else {
              next.set(key, val);
            }
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Debounce search text -> URL query string (300ms)
  const handleSearchChange = useCallback(
    (nextQ: string) => {
      setSearchInput(nextQ);
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      debounceRef.current = window.setTimeout(() => {
        updateParams({ q: nextQ.trim() ? nextQ.trim() : null });
      }, 300);
    },
    [updateParams]
  );

  useEffect(
    () => () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    },
    []
  );

  // Reactive data fetch bound to URL query string with AbortController cancellation
  useEffect(() => {
    const query: InferenceLogQuery = {
      q: urlQ,
      status: urlStatus,
      model: urlModel,
      nodeId: urlNode,
      sortField: urlSortField,
      sortDirection: urlSortDir,
    };
    const promise = dispatch(searchInferenceLogsAsync(query));
    return () => {
      promise.abort();
    };
  }, [dispatch, urlQ, urlStatus, urlModel, urlNode, urlSortField, urlSortDir]);

  const handleStatusFilterChange = useCallback(
    (nextStatus: InferenceLogStatusFilter) => {
      updateParams({ status: nextStatus });
    },
    [updateParams]
  );

  const handleModelFilterChange = useCallback(
    (nextModel: 'all' | EdgeModelId) => {
      updateParams({ model: nextModel });
    },
    [updateParams]
  );

  const handleNodeFilterChange = useCallback(
    (nextNode: 'all' | string) => {
      updateParams({ node: nextNode });
    },
    [updateParams]
  );

  const handleSortChange = useCallback(
    (field: InferenceLogSortField) => {
      const nextDir: SortDirection =
        urlSortField === field ? (urlSortDir === 'asc' ? 'desc' : 'asc') : 'desc';
      updateParams({ sort: field, dir: nextDir });
    },
    [updateParams, urlSortField, urlSortDir]
  );

  const handleToggleFlag = useCallback(
    (recordId: string) => {
      if (!canFlag) return;
      void dispatch(toggleLogFlagAsync(recordId));
    },
    [dispatch, canFlag]
  );

  const handleClearAllFlags = useCallback(() => {
    if (!canFlag) return;
    void dispatch(clearAllFlagsAsync());
  }, [dispatch, canFlag]);

  const handleInspectLog = useCallback(
    (recordId: string) => {
      navigate(`/logs/${recordId}`, {
        state: { returnSearch: searchParams.toString() },
      });
    },
    [navigate, searchParams]
  );

  const handleInspectNode = useCallback(
    (nodeId: string) => {
      dispatch(selectEdgeNode(nodeId));
      if (canViewNodes) {
        navigate(`/nodes/${nodeId}/overview`, {
          state: { returnSearch: searchParams.toString() },
        });
      } else {
        navigate(`/telemetry?node=${encodeURIComponent(nodeId)}`);
      }
    },
    [dispatch, navigate, canViewNodes, searchParams]
  );

  const handleRefresh = useCallback(() => {
    void dispatch(
      searchInferenceLogsAsync({
        q: urlQ,
        status: urlStatus,
        model: urlModel,
        nodeId: urlNode,
        sortField: urlSortField,
        sortDirection: urlSortDir,
        force: true,
      })
    );
  }, [dispatch, urlQ, urlStatus, urlModel, urlNode, urlSortField, urlSortDir]);

  return (
    <Profiler id="InferenceLogs" onRender={recordProfilerRender}>
      <InferenceLogsPresenter
        records={records}
        nodes={nodes}
        totalCount={totalCount}
        status={status}
        error={error}
        requestStats={requestStats}
        canFlag={canFlag}
        lockedNodeId={lockedNodeId}
        searchQuery={searchInput}
        statusFilter={urlStatus}
        modelFilter={urlModel}
        nodeFilter={urlNode}
        sortField={urlSortField}
        sortDir={urlSortDir}
        onSearchChange={handleSearchChange}
        onStatusFilterChange={handleStatusFilterChange}
        onModelFilterChange={handleModelFilterChange}
        onNodeFilterChange={handleNodeFilterChange}
        onSortChange={handleSortChange}
        onToggleFlag={handleToggleFlag}
        onClearAllFlags={handleClearAllFlags}
        onInspectLog={handleInspectLog}
        onInspectNode={handleInspectNode}
        onRefresh={handleRefresh}
      />
    </Profiler>
  );
};

export default InferenceLogsContainer;
