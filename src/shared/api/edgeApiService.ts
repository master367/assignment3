import {
  ApiSimulationConfig,
  CreateAlertPayload,
  CreateEdgeNodePayload,
  DashboardSummary,
  DetectionSettings,
  DrowsinessAlert,
  EdgeModelId,
  EdgeNode,
  InferenceLogQuery,
  InferenceLogRecord,
  InferenceLogSearchResult,
  ResearcherProfile,
  ResearcherRole,
  StreamScenario,
  TelemetrySample,
} from '../types/domain';
import {
  buildInitialDashboardSummary,
  createResearcherProfile,
  EDGE_MODELS,
  generateInferenceLogsDataset,
  generateTimeSeriesWindow,
  INITIAL_ALERTS,
  INITIAL_EDGE_NODES,
  INITIAL_SETTINGS,
} from './mockDatabase';

export function serializeInferenceLogQuery(query: InferenceLogQuery): string {
  return JSON.stringify({
    q: query.q.trim().toLowerCase(),
    status: query.status,
    model: query.model,
    nodeId: query.nodeId,
    onlyFlagged: Boolean(query.onlyFlagged),
    sortField: query.sortField,
    sortDirection: query.sortDirection,
  });
}

function createAbortError(message = 'The operation was aborted.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

export interface IEdgeApiService {
  getSimulationConfig(): ApiSimulationConfig;
  setSimulationConfig(patch: Partial<ApiSimulationConfig>): ApiSimulationConfig;
  loginResearcher(role: ResearcherRole): Promise<ResearcherProfile>;
  updateProfile(patch: Partial<ResearcherProfile>): Promise<ResearcherProfile>;
  fetchDashboardSummary(): Promise<DashboardSummary>;
  fetchEdgeNodes(): Promise<EdgeNode[]>;
  fetchEdgeNodeById(nodeId: string, signal?: AbortSignal): Promise<EdgeNode>;
  deployModelToNode(nodeId: string, modelId: EdgeModelId): Promise<EdgeNode>;
  calibrateEdgeNode(nodeId: string): Promise<EdgeNode>;
  createEdgeNode(payload: CreateEdgeNodePayload): Promise<EdgeNode>;
  fetchTelemetrySeries(
    nodeId: string,
    windowSec: number,
    scenario: StreamScenario,
    signal?: AbortSignal
  ): Promise<TelemetrySample[]>;
  fetchInferenceLogs(signal?: AbortSignal): Promise<InferenceLogRecord[]>;
  searchInferenceLogs(
    query: InferenceLogQuery,
    signal?: AbortSignal
  ): Promise<InferenceLogSearchResult>;
  fetchInferenceLogById(logId: string, signal?: AbortSignal): Promise<InferenceLogRecord>;
  toggleInferenceLogFlag(recordId: string, signal?: AbortSignal): Promise<InferenceLogRecord>;
  clearAllInferenceLogFlags(signal?: AbortSignal): Promise<void>;
  fetchAlerts(): Promise<DrowsinessAlert[]>;
  acknowledgeAlert(alertId: string): Promise<string>;
  acknowledgeAllAlerts(): Promise<void>;
  createAlert(payload: CreateAlertPayload): Promise<DrowsinessAlert>;
  fetchSettings(): Promise<DetectionSettings>;
  updateSettings(settings: DetectionSettings): Promise<DetectionSettings>;
}

export class EdgeApiService implements IEdgeApiService {
  private simulationConfig: ApiSimulationConfig = {
    latencyMs: 360,
    simulateError: false,
  };

  private nodes: EdgeNode[] = INITIAL_EDGE_NODES.map((n) => ({ ...n }));
  private alerts: DrowsinessAlert[] = INITIAL_ALERTS.map((a) => ({ ...a }));
  private settings: DetectionSettings = { ...INITIAL_SETTINGS };
  private profile: ResearcherProfile = createResearcherProfile('Lead ML Researcher');
  private inferenceLogs: InferenceLogRecord[] = generateInferenceLogsDataset(3000);

  public getSimulationConfig(): ApiSimulationConfig {
    return { ...this.simulationConfig };
  }

  public setSimulationConfig(patch: Partial<ApiSimulationConfig>): ApiSimulationConfig {
    this.simulationConfig = {
      ...this.simulationConfig,
      ...patch,
    };
    return this.getSimulationConfig();
  }

  public resetMockState(): void {
    this.simulationConfig = { latencyMs: 320, simulateError: false };
    this.nodes = INITIAL_EDGE_NODES.map((n) => ({ ...n }));
    this.alerts = INITIAL_ALERTS.map((a) => ({ ...a }));
    this.settings = { ...INITIAL_SETTINGS };
    this.profile = createResearcherProfile('Lead ML Researcher');
    this.inferenceLogs = generateInferenceLogsDataset(3000);
  }

  private async simulateNetwork(signal?: AbortSignal, extraDelayMs = 0): Promise<number> {
    if (signal?.aborted) {
      throw createAbortError();
    }
    const delayMs = Math.max(0, this.simulationConfig.latencyMs + extraDelayMs);
    const start = Date.now();

    if (delayMs > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        }, delayMs);

        const onAbort = () => {
          clearTimeout(timer);
          reject(createAbortError());
        };

        signal?.addEventListener('abort', onAbort, { once: true });
      });
    }

    if (signal?.aborted) {
      throw createAbortError();
    }

    if (this.simulationConfig.simulateError) {
      throw new Error(
        'Edge Telemetry Gateway Error (HTTP 503): Simulated REST API failure is enabled.'
      );
    }

    return Math.max(1, Date.now() - start);
  }

  public async loginResearcher(role: ResearcherRole): Promise<ResearcherProfile> {
    await this.simulateNetwork();
    this.profile = createResearcherProfile(role);
    return { ...this.profile };
  }

  public async updateProfile(patch: Partial<ResearcherProfile>): Promise<ResearcherProfile> {
    await this.simulateNetwork();
    this.profile = { ...this.profile, ...patch };
    return { ...this.profile };
  }

  public async fetchDashboardSummary(): Promise<DashboardSummary> {
    await this.simulateNetwork();
    const summary = buildInitialDashboardSummary();
    return {
      ...summary,
      hourlyTrend: summary.hourlyTrend.map((p) => ({ ...p })),
      modelBenchmarks: summary.modelBenchmarks.map((m) => ({ ...m })),
    };
  }

  public async fetchEdgeNodes(): Promise<EdgeNode[]> {
    await this.simulateNetwork();
    return this.nodes.map((n) => ({ ...n }));
  }

  public async fetchEdgeNodeById(nodeId: string, signal?: AbortSignal): Promise<EdgeNode> {
    await this.simulateNetwork(signal);
    const node = this.nodes.find((n) => n.id === nodeId);
    if (!node) {
      throw new Error(`Edge node ${nodeId} not found (404).`);
    }
    return { ...node };
  }

  public async deployModelToNode(nodeId: string, modelId: EdgeModelId): Promise<EdgeNode> {
    await this.simulateNetwork();
    const idx = this.nodes.findIndex((n) => n.id === nodeId);
    if (idx === -1) {
      throw new Error(`Edge node ${nodeId} not found.`);
    }
    const model = EDGE_MODELS[modelId];
    const updated: EdgeNode = {
      ...this.nodes[idx],
      activeModel: modelId,
      cpuLoadPct: Math.min(92, Math.max(18, Math.round(model.avgLatencyMs * 3.8))),
      lastSyncIso: new Date().toISOString(),
    };
    this.nodes[idx] = updated;
    return { ...updated };
  }

  public async calibrateEdgeNode(nodeId: string): Promise<EdgeNode> {
    await this.simulateNetwork();
    const idx = this.nodes.findIndex((n) => n.id === nodeId);
    if (idx === -1) {
      throw new Error(`Edge node ${nodeId} not found.`);
    }
    const updated: EdgeNode = {
      ...this.nodes[idx],
      status: 'online',
      meanPerclos: 10.2,
      currentDrowsinessScore: 0.18,
      baselineEar: 0.31,
      lastSyncIso: new Date().toISOString(),
    };
    this.nodes[idx] = updated;
    return { ...updated };
  }

  public async createEdgeNode(payload: CreateEdgeNodePayload): Promise<EdgeNode> {
    await this.simulateNetwork();
    const newNode: EdgeNode = {
      id: `EDGE-NODE-${String(this.nodes.length + 1).padStart(2, '0')}`,
      name: payload.name,
      hardware: payload.hardware,
      vehicleOrRig: payload.vehicleOrRig,
      subjectName: payload.subjectName,
      status: 'online',
      activeModel: payload.activeModel,
      samplingRateHz: payload.samplingRateHz,
      batteryPct: 100,
      cpuLoadPct: Math.round(EDGE_MODELS[payload.activeModel].avgLatencyMs * 3.6),
      meanPerclos: 9.8,
      currentDrowsinessScore: 0.21,
      baselineEar: 0.31,
      lastSyncIso: new Date().toISOString(),
    };
    this.nodes = [newNode, ...this.nodes];
    return { ...newNode };
  }

  public async fetchTelemetrySeries(
    nodeId: string,
    windowSec: number,
    scenario: StreamScenario,
    signal?: AbortSignal
  ): Promise<TelemetrySample[]> {
    await this.simulateNetwork(signal);
    const node = this.nodes.find((n) => n.id === nodeId) ?? this.nodes[0];
    return generateTimeSeriesWindow(node, windowSec, scenario, 0);
  }

  public async fetchInferenceLogs(signal?: AbortSignal): Promise<InferenceLogRecord[]> {
    await this.simulateNetwork(signal);
    return this.inferenceLogs.map((r) => ({ ...r }));
  }

  public async searchInferenceLogs(
    query: InferenceLogQuery,
    signal?: AbortSignal
  ): Promise<InferenceLogSearchResult> {
    const latencyMs = await this.simulateNetwork(signal);
    const normalizedQuery = query.q.trim().toLowerCase();

    const filtered = this.inferenceLogs.filter((row) => {
      if (query.onlyFlagged && !row.flagged) return false;
      if (query.status === 'flagged' && !row.flagged) return false;
      if (
        query.status !== 'all' &&
        query.status !== 'flagged' &&
        row.status !== query.status
      ) {
        return false;
      }
      if (query.model !== 'all' && row.modelId !== query.model) return false;
      if (query.nodeId !== 'all' && row.nodeId !== query.nodeId) return false;
      if (normalizedQuery) {
        const haystack =
          `${row.id} ${row.nodeId} ${row.nodeName} ${row.subjectName} ${row.modelId} ${row.vehicleOrRig} ${row.scenario}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });

    const multiplier = query.sortDirection === 'asc' ? 1 : -1;
    const sorted = [...filtered].sort(
      (a, b) => (a[query.sortField] - b[query.sortField]) * multiplier
    );

    let scoreSum = 0;
    let criticalCount = 0;
    let microsleepCount = 0;
    let flaggedCount = 0;
    const latencies = new Array<number>(sorted.length);

    for (let i = 0; i < sorted.length; i += 1) {
      const rec = sorted[i];
      scoreSum += rec.drowsinessScore;
      if (rec.status === 'critical') criticalCount += 1;
      if (rec.isMicrosleep) microsleepCount += 1;
      if (rec.flagged) flaggedCount += 1;
      latencies[i] = rec.inferenceLatencyMs;
    }

    latencies.sort((a, b) => a - b);
    const meanDrowsinessScore = sorted.length > 0 ? scoreSum / sorted.length : 0;
    const p95LatencyMs =
      latencies.length > 0
        ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))]
        : 0;

    return {
      records: sorted.map((r) => ({ ...r })),
      totalCount: this.inferenceLogs.length,
      matchedCount: sorted.length,
      flaggedCount,
      criticalCount,
      microsleepCount,
      meanDrowsinessScore,
      p95LatencyMs,
      queryKey: serializeInferenceLogQuery(query),
      fetchedAt: new Date().toISOString(),
      latencyMs,
      fromCache: false,
    };
  }

  public async fetchInferenceLogById(
    logId: string,
    signal?: AbortSignal
  ): Promise<InferenceLogRecord> {
    await this.simulateNetwork(signal);
    const record = this.inferenceLogs.find((r) => r.id === logId);
    if (!record) {
      throw new Error(`Inference log ${logId} not found (404).`);
    }
    return { ...record };
  }

  public async toggleInferenceLogFlag(
    recordId: string,
    signal?: AbortSignal
  ): Promise<InferenceLogRecord> {
    await this.simulateNetwork(signal, -Math.round(this.simulationConfig.latencyMs * 0.6));
    const idx = this.inferenceLogs.findIndex((r) => r.id === recordId);
    if (idx === -1) {
      throw new Error(`Inference log ${recordId} not found.`);
    }
    const updated = { ...this.inferenceLogs[idx], flagged: !this.inferenceLogs[idx].flagged };
    this.inferenceLogs[idx] = updated;
    return { ...updated };
  }

  public async clearAllInferenceLogFlags(signal?: AbortSignal): Promise<void> {
    await this.simulateNetwork(signal, -Math.round(this.simulationConfig.latencyMs * 0.5));
    this.inferenceLogs = this.inferenceLogs.map((r) =>
      r.flagged ? { ...r, flagged: false } : r
    );
  }

  public async fetchAlerts(): Promise<DrowsinessAlert[]> {
    await this.simulateNetwork();
    return this.alerts.map((a) => ({ ...a }));
  }

  public async acknowledgeAlert(alertId: string): Promise<string> {
    await this.simulateNetwork();
    this.alerts = this.alerts.map((a) =>
      a.id === alertId ? { ...a, acknowledged: true } : a
    );
    return alertId;
  }

  public async acknowledgeAllAlerts(): Promise<void> {
    await this.simulateNetwork();
    this.alerts = this.alerts.map((a) => ({ ...a, acknowledged: true }));
  }

  public async createAlert(payload: CreateAlertPayload): Promise<DrowsinessAlert> {
    await this.simulateNetwork();
    const alert: DrowsinessAlert = {
      id: `ALT-${Math.floor(1000 + Math.random() * 9000)}`,
      ...payload,
      timestamp: new Date().toISOString(),
      acknowledged: false,
    };
    this.alerts = [alert, ...this.alerts];
    return { ...alert };
  }

  public async fetchSettings(): Promise<DetectionSettings> {
    await this.simulateNetwork();
    return { ...this.settings };
  }

  public async updateSettings(settings: DetectionSettings): Promise<DetectionSettings> {
    await this.simulateNetwork();
    this.settings = { ...settings };
    return { ...this.settings };
  }
}

export const edgeApiService = new EdgeApiService();
