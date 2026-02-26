import {
  IBaselineSnapshot,
  IMetricDeviation,
  IMetricsCollector,
  IServiceMetric,
} from "../interfaces/contracts";
import { JsonLogger } from "../utils/logger";

interface IMonitoringProvider {
  name: "sentinelone" | "dynatrace";
  fetchMetrics(): Promise<IServiceMetric[]>;
}

class SentinelOneProvider implements IMonitoringProvider {
  readonly name = "sentinelone" as const;
  constructor(private readonly endpoints: string[]) {}

  async fetchMetrics(): Promise<IServiceMetric[]> {
    return this.endpoints.map((endpoint) => this.generateMetric(endpoint));
  }

  private generateMetric(endpoint: string): IServiceMetric {
    return {
      timestamp: new Date().toISOString(),
      endpoint,
      latencyMs: 90 + Math.random() * 200,
      errorRate: Math.random() * 0.08,
      trafficRps: 80 + Math.random() * 140,
      sloBurnRate: 0.7 + Math.random() * 2.8,
      source: this.name,
    };
  }
}

class DynatraceProvider implements IMonitoringProvider {
  readonly name = "dynatrace" as const;
  constructor(private readonly endpoints: string[]) {}

  async fetchMetrics(): Promise<IServiceMetric[]> {
    return this.endpoints.map((endpoint) => this.generateMetric(endpoint));
  }

  private generateMetric(endpoint: string): IServiceMetric {
    return {
      timestamp: new Date().toISOString(),
      endpoint,
      latencyMs: 100 + Math.random() * 180,
      errorRate: Math.random() * 0.06,
      trafficRps: 70 + Math.random() * 160,
      sloBurnRate: 0.6 + Math.random() * 2.6,
      source: this.name,
    };
  }
}

/**
 * Metrics collector acts as the signal ingestion layer.
 * It abstracts external monitoring providers and keeps historical telemetry in memory.
 */
export class MetricsCollector implements IMetricsCollector {
  private readonly providers: IMonitoringProvider[];
  private readonly history = new Map<string, IServiceMetric[]>();
  private readonly baselineCache = new Map<string, IBaselineSnapshot>();
  private readonly deviations: IMetricDeviation[] = [];

  constructor(endpoints: string[], private readonly logger: JsonLogger, private readonly baselineWindow = 10) {
    this.providers = [new SentinelOneProvider(endpoints), new DynatraceProvider(endpoints)];
  }

  async collect(): Promise<IServiceMetric[]> {
    const batches = await Promise.all(this.providers.map((provider) => provider.fetchMetrics()));
    const raw = batches.flat();

    const merged = this.mergeProviderMetrics(raw);
    this.persist(merged);
    this.computeBaselines();
    this.computeDeviations(merged);

    this.logger.info("metrics_collected", {
      endpoints: merged.map((m) => m.endpoint),
      sampleCount: merged.length,
    });

    return merged;
  }

  getBaselines(): Map<string, IBaselineSnapshot> {
    return this.baselineCache;
  }

  getDeviations(): IMetricDeviation[] {
    return [...this.deviations];
  }

  private mergeProviderMetrics(raw: IServiceMetric[]): IServiceMetric[] {
    const grouped = new Map<string, IServiceMetric[]>();

    for (const metric of raw) {
      grouped.set(metric.endpoint, [...(grouped.get(metric.endpoint) ?? []), metric]);
    }

    return [...grouped.entries()].map(([endpoint, metrics]) => {
      const count = metrics.length;
      return {
        timestamp: new Date().toISOString(),
        endpoint,
        latencyMs: this.avg(metrics.map((m) => m.latencyMs)),
        errorRate: this.avg(metrics.map((m) => m.errorRate)),
        trafficRps: this.avg(metrics.map((m) => m.trafficRps)),
        sloBurnRate: this.avg(metrics.map((m) => m.sloBurnRate)),
        source: count > 1 ? "dynatrace" : metrics[0].source,
      };
    });
  }

  private persist(metrics: IServiceMetric[]): void {
    for (const metric of metrics) {
      const existing = this.history.get(metric.endpoint) ?? [];
      const next = [...existing, metric].slice(-this.baselineWindow * 4);
      this.history.set(metric.endpoint, next);
    }
  }

  private computeBaselines(): void {
    for (const [endpoint, samples] of this.history.entries()) {
      const window = samples.slice(-this.baselineWindow);
      const baseline: IBaselineSnapshot = {
        endpoint,
        avgLatencyMs: this.avg(window.map((s) => s.latencyMs)),
        avgErrorRate: this.avg(window.map((s) => s.errorRate)),
        avgTrafficRps: this.avg(window.map((s) => s.trafficRps)),
        avgSloBurnRate: this.avg(window.map((s) => s.sloBurnRate)),
        sampleSize: window.length,
      };

      this.baselineCache.set(endpoint, baseline);
    }
  }

  private computeDeviations(current: IServiceMetric[]): void {
    this.deviations.length = 0;

    for (const metric of current) {
      const baseline = this.baselineCache.get(metric.endpoint);
      if (!baseline) continue;

      this.deviations.push({
        endpoint: metric.endpoint,
        latencyDeviationPct: this.deviation(metric.latencyMs, baseline.avgLatencyMs),
        errorDeviationPct: this.deviation(metric.errorRate, baseline.avgErrorRate),
        trafficDeviationPct: this.deviation(metric.trafficRps, baseline.avgTrafficRps),
        burnDeviationPct: this.deviation(metric.sloBurnRate, baseline.avgSloBurnRate),
      });
    }
  }

  private avg(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((acc, n) => acc + n, 0) / values.length;
  }

  private deviation(current: number, baseline: number): number {
    if (baseline === 0) return 0;
    return ((current - baseline) / baseline) * 100;
  }
}
