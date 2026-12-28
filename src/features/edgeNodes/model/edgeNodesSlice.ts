import { createAsyncThunk, createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  AsyncStatus,
  CreateEdgeNodePayload,
  EDGE_MODELS,
  EdgeModelId,
  EdgeNode,
  ThunkApiConfig,
} from '@/shared';

export interface EdgeNodesState {
  nodes: EdgeNode[];
  selectedNodeId: string;
  selectedNodeDetail: EdgeNode | null;
  detailStatus: AsyncStatus;
  detailError: string | null;
  busyNodeId: string | null;
  status: AsyncStatus;
  error: string | null;
}

const initialState: EdgeNodesState = {
  nodes: [],
  selectedNodeId: 'EDGE-ESP32S3-03',
  selectedNodeDetail: null,
  detailStatus: 'idle',
  detailError: null,
  busyNodeId: null,
  status: 'idle',
  error: null,
};

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err && typeof err === 'object' && 'name' in err) {
    return (err as { name?: string }).name === 'AbortError';
  }
  return false;
}

export const fetchEdgeNodesAsync = createAsyncThunk<EdgeNode[], void, ThunkApiConfig>(
  'edgeNodes/fetchAll',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.api.fetchEdgeNodes();
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to fetch edge nodes');
    }
  }
);

export const fetchEdgeNodeByIdAsync = createAsyncThunk<EdgeNode, string, ThunkApiConfig>(
  'edgeNodes/fetchById',
  async (nodeId, { extra, signal, rejectWithValue }) => {
    try {
      return await extra.api.fetchEdgeNodeById(nodeId, signal);
    } catch (err) {
      if (isAbortError(err, signal)) throw err;
      return rejectWithValue(
        err instanceof Error ? err.message : `Edge node ${nodeId} not found`
      );
    }
  }
);

export const deployNodeModelAsync = createAsyncThunk<
  EdgeNode,
  { nodeId: string; modelId: EdgeModelId },
  ThunkApiConfig
>('edgeNodes/deployModel', async ({ nodeId, modelId }, { extra, rejectWithValue }) => {
  try {
    return await extra.api.deployModelToNode(nodeId, modelId);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Model OTA deployment failed');
  }
});

export const calibrateNodeAsync = createAsyncThunk<EdgeNode, string, ThunkApiConfig>(
  'edgeNodes/calibrate',
  async (nodeId, { extra, rejectWithValue }) => {
    try {
      return await extra.api.calibrateEdgeNode(nodeId);
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Calibration failed');
    }
  }
);

export const createEdgeNodeAsync = createAsyncThunk<
  EdgeNode,
  CreateEdgeNodePayload,
  ThunkApiConfig
>('edgeNodes/create', async (payload, { extra, rejectWithValue }) => {
  try {
    return await extra.api.createEdgeNode(payload);
  } catch (err) {
    return rejectWithValue(err instanceof Error ? err.message : 'Failed to register edge node');
  }
});

const edgeNodesSlice = createSlice({
  name: 'edgeNodes',
  initialState,
  reducers: {
    selectEdgeNode(state, action: PayloadAction<string>) {
      state.selectedNodeId = action.payload;
    },
    updateNodeLiveMetrics(
      state,
      action: PayloadAction<{ nodeId: string; drowsinessScore: number; perclos: number }>
    ) {
      const target = state.nodes.find((n) => n.id === action.payload.nodeId);
      if (target) {
        target.currentDrowsinessScore = action.payload.drowsinessScore;
        target.meanPerclos = action.payload.perclos;
        target.lastSyncIso = new Date().toISOString();
        target.status =
          action.payload.drowsinessScore >= 0.72
            ? 'critical'
            : action.payload.drowsinessScore >= 0.5
              ? 'warning'
              : 'online';
        if (state.selectedNodeDetail?.id === target.id) {
          state.selectedNodeDetail = { ...target };
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEdgeNodesAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchEdgeNodesAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.nodes = action.payload;
        if (
          action.payload.length > 0 &&
          !action.payload.some((n) => n.id === state.selectedNodeId)
        ) {
          state.selectedNodeId = action.payload[0].id;
        }
      })
      .addCase(fetchEdgeNodesAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to fetch edge fleet';
      })
      .addCase(fetchEdgeNodeByIdAsync.pending, (state) => {
        state.detailStatus = 'loading';
        state.detailError = null;
      })
      .addCase(fetchEdgeNodeByIdAsync.fulfilled, (state, action) => {
        state.detailStatus = 'succeeded';
        state.selectedNodeDetail = action.payload;
        state.selectedNodeId = action.payload.id;
        const exists = state.nodes.some((n) => n.id === action.payload.id);
        state.nodes = exists
          ? state.nodes.map((n) => (n.id === action.payload.id ? action.payload : n))
          : [action.payload, ...state.nodes];
      })
      .addCase(fetchEdgeNodeByIdAsync.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.detailStatus = 'failed';
        state.detailError = action.payload ?? 'Edge node not found';
      })
      .addCase(deployNodeModelAsync.pending, (state, action) => {
        state.busyNodeId = action.meta.arg.nodeId;
        state.error = null;
      })
      .addCase(deployNodeModelAsync.fulfilled, (state, action) => {
        state.busyNodeId = null;
        state.nodes = state.nodes.map((n) => (n.id === action.payload.id ? action.payload : n));
        if (state.selectedNodeDetail?.id === action.payload.id) {
          state.selectedNodeDetail = action.payload;
        }
      })
      .addCase(deployNodeModelAsync.rejected, (state, action) => {
        state.busyNodeId = null;
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to deploy edge model';
      })
      .addCase(calibrateNodeAsync.pending, (state, action) => {
        state.busyNodeId = action.meta.arg;
        state.error = null;
      })
      .addCase(calibrateNodeAsync.fulfilled, (state, action) => {
        state.busyNodeId = null;
        state.nodes = state.nodes.map((n) => (n.id === action.payload.id ? action.payload : n));
        if (state.selectedNodeDetail?.id === action.payload.id) {
          state.selectedNodeDetail = action.payload;
        }
      })
      .addCase(calibrateNodeAsync.rejected, (state, action) => {
        state.busyNodeId = null;
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to calibrate node';
      })
      .addCase(createEdgeNodeAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(createEdgeNodeAsync.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.nodes = [action.payload, ...state.nodes];
        state.selectedNodeId = action.payload.id;
      })
      .addCase(createEdgeNodeAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Failed to register edge node';
      });
  },
});

export const { selectEdgeNode, updateNodeLiveMetrics } = edgeNodesSlice.actions;
export const edgeNodesReducer = edgeNodesSlice.reducer;

export const selectSelectedEdgeNode = createSelector(
  [
    (state: { edgeNodes: EdgeNodesState }) => state.edgeNodes.nodes,
    (state: { edgeNodes: EdgeNodesState }) => state.edgeNodes.selectedNodeId,
  ],
  (nodes, selectedId) => nodes.find((n) => n.id === selectedId) ?? nodes[0]
);

export const selectFleetMeanLatencyMs = createSelector(
  [(state: { edgeNodes: EdgeNodesState }) => state.edgeNodes.nodes],
  (nodes) => {
    if (nodes.length === 0) return 0;
    const total = nodes.reduce((sum, node) => sum + EDGE_MODELS[node.activeModel].avgLatencyMs, 0);
    return Number((total / nodes.length).toFixed(2));
  }
);
