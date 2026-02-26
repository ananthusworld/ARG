import {
  IMetricDeviation,
  IReliabilityBrain,
  IRiskAssessment,
  IRiskWeights,
  IServiceMetric,
} from "../interfaces/contracts";
import { ENDPOINT_SLO } from "../config/defaults";

/**
 * ReliabilityBrain transforms signals into predictive risk assessments.
 * Risk formula (0-100):
 * risk = 100 * [ (latencyWeight * normalizedLatencyDeviation)
 *              + (errorWeight   * normalizedErrorRate)
 *              + (burnWeight    * normalizedBurnRate) ]
 */
export class ReliabilityBrain implements IReliabilityBrain {
  constructor(private weights: IRiskWeights) {}

  setWeights(weights: IRiskWeights): void {
    this.weights = weights;
  }

  getWeights(): IRiskWeights {
    return this.weights;
  }

  async analyze(metrics: IServiceMetric[], deviations: IMetricDeviation[]): Promise<IRiskAssessment[]> {
    return metrics.map((metric) => {
      const deviation = deviations.find((d) => d.endpoint === metric.endpoint);
      const normalizedLatencyDeviation = this.normalize(Math.max(0, deviation?.latencyDeviationPct ?? 0), 0, 200);
      const normalizedErrorRate = this.normalize(metric.errorRate, 0, 0.2);
      const normalizedBurnRate = this.normalize(metric.sloBurnRate, 0, 4);

      const weightedRisk =
        this.weights.latencyWeight * normalizedLatencyDeviation +
        this.weights.errorWeight * normalizedErrorRate +
        this.weights.burnWeight * normalizedBurnRate;

      const correlation = this.correlationSignal(metric, deviation);
      const riskScore = Math.min(100, Math.max(0, Math.round((weightedRisk * 0.85 + correlation * 0.15) * 100)));

      const sloTargets = ENDPOINT_SLO[metric.endpoint] ?? { latencyTargetMs: 200, errorRateTarget: 0.02 };
      const sloStatus = this.deriveSloStatus(metric, sloTargets.latencyTargetMs, sloTargets.errorRateTarget);
      const predictedCustomerImpact = this.predictImpact(riskScore, metric.trafficRps);
      const reasons = this.buildReasons(metric, deviation, sloStatus);

      return {
        endpoint: metric.endpoint,
        riskScore,
        correlation,
        sloStatus,
        predictedCustomerImpact,
        reasons,
        normalizedSignals: {
          latencyDeviation: normalizedLatencyDeviation,
          errorRate: normalizedErrorRate,
          sloBurnRate: normalizedBurnRate,
        },
      };
    });
  }

  private correlationSignal(metric: IServiceMetric, deviation?: IMetricDeviation): number {
    const deviationBoost = deviation && deviation.latencyDeviationPct > 15 && deviation.burnDeviationPct > 10 ? 1 : 0;
    const highErrorAndLatency = metric.errorRate > 0.03 && metric.latencyMs > 200 ? 1 : 0;
    const saturatedTraffic = metric.trafficRps > 180 && metric.sloBurnRate > 1.8 ? 1 : 0;

    return (deviationBoost + highErrorAndLatency + saturatedTraffic) / 3;
  }

  private deriveSloStatus(
    metric: IServiceMetric,
    latencyTargetMs: number,
    errorRateTarget: number,
  ): "healthy" | "at_risk" | "breach_imminent" {
    if (metric.latencyMs > latencyTargetMs * 1.25 || metric.errorRate > errorRateTarget * 1.5 || metric.sloBurnRate > 2) {
      return "breach_imminent";
    }

    if (metric.latencyMs > latencyTargetMs || metric.errorRate > errorRateTarget || metric.sloBurnRate > 1.2) {
      return "at_risk";
    }

    return "healthy";
  }

  private predictImpact(riskScore: number, trafficRps: number): "low" | "medium" | "high" | "critical" {
    if (riskScore > 85 || (riskScore > 75 && trafficRps > 170)) return "critical";
    if (riskScore > 65) return "high";
    if (riskScore > 35) return "medium";
    return "low";
  }

  private buildReasons(
    metric: IServiceMetric,
    deviation: IMetricDeviation | undefined,
    sloStatus: "healthy" | "at_risk" | "breach_imminent",
  ): string[] {
    const reasons: string[] = [];

    if ((deviation?.latencyDeviationPct ?? 0) > 15) reasons.push("latency_deviation_detected");
    if (metric.errorRate > 0.025) reasons.push("error_rate_rising");
    if (metric.sloBurnRate > 1.4) reasons.push("slo_burn_rate_elevated");
    if (sloStatus !== "healthy") reasons.push(`slo_status_${sloStatus}`);

    return reasons.length ? reasons : ["stable"];
  }

  private normalize(value: number, min: number, max: number): number {
    if (value <= min) return 0;
    if (value >= max) return 1;
    return (value - min) / (max - min);
  }
}
