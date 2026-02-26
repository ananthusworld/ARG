export interface ILoopConfig {
  intervalMs: number;
  maxIterations?: number;
  mode: ExecutionMode;
}

export type ExecutionMode = "suggest" | "auto";
export type BusinessImpact = "low" | "medium" | "high" | "critical";
export type MitigationStrategy =
  | "monitor"
  | "alert_and_scale"
  | "traffic_shift"
  | "rollback_disable_feature";

export interface IServiceMetric {
  timestamp: string;
  endpoint: string;
  latencyMs: number;
  errorRate: number;
  trafficRps: number;
  sloBurnRate: number;
  source: "sentinelone" | "dynatrace";
}

export interface IBaselineSnapshot {
  endpoint: string;
  avgLatencyMs: number;
  avgErrorRate: number;
  avgTrafficRps: number;
  avgSloBurnRate: number;
  sampleSize: number;
}

export interface IMetricDeviation {
  endpoint: string;
  latencyDeviationPct: number;
  errorDeviationPct: number;
  trafficDeviationPct: number;
  burnDeviationPct: number;
}

export interface IRiskWeights {
  latencyWeight: number;
  errorWeight: number;
  burnWeight: number;
}

export interface IRiskAssessment {
  endpoint: string;
  riskScore: number;
  correlation: number;
  sloStatus: "healthy" | "at_risk" | "breach_imminent";
  predictedCustomerImpact: BusinessImpact;
  reasons: string[];
  normalizedSignals: {
    latencyDeviation: number;
    errorRate: number;
    sloBurnRate: number;
  };
}

export interface IActionPlan {
  endpoint: string;
  strategy: MitigationStrategy;
  mode: ExecutionMode;
  businessImpact: BusinessImpact;
  requireApproval: boolean;
  shouldExecute: boolean;
  rationale: string;
}

export interface IActionResult {
  endpoint: string;
  strategy: MitigationStrategy;
  executed: boolean;
  success: boolean;
  actions: string[];
  verification: {
    sloRestored: boolean;
    postActionLatencyMs: number;
    postActionErrorRate: number;
    postActionBurnRate: number;
  };
}

export interface IIncidentRecord {
  timestamp: string;
  endpoint: string;
  riskScore: number;
  predictedImpact: BusinessImpact;
  strategy: MitigationStrategy;
  executed: boolean;
  success: boolean;
  falsePositive: boolean;
}

export interface IMetricsCollector {
  collect(): Promise<IServiceMetric[]>;
  getBaselines(): Map<string, IBaselineSnapshot>;
  getDeviations(): IMetricDeviation[];
}

export interface IReliabilityBrain {
  analyze(metrics: IServiceMetric[], deviations: IMetricDeviation[]): Promise<IRiskAssessment[]>;
  setWeights(weights: IRiskWeights): void;
  getWeights(): IRiskWeights;
}

export interface IDecisionEngine {
  decide(assessments: IRiskAssessment[]): Promise<IActionPlan[]>;
}

export interface IActionController {
  execute(plans: IActionPlan[], metrics: IServiceMetric[]): Promise<IActionResult[]>;
}

export interface IValidationAndLearning {
  learn(assessments: IRiskAssessment[], results: IActionResult[]): Promise<void>;
  getIncidentRecords(): IIncidentRecord[];
  getSuggestedWeights(): IRiskWeights | null;
}
