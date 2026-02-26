import { ILoopConfig, IRiskWeights } from "../interfaces/contracts";

export const DEFAULT_LOOP_CONFIG: ILoopConfig = {
  intervalMs: Number(process.env.ARG_LOOP_INTERVAL_MS ?? 5000),
  maxIterations: Number(process.env.ARG_MAX_ITERATIONS ?? 8),
  mode: (process.env.ARG_MODE as "suggest" | "auto") ?? "auto",
};

export const DEFAULT_RISK_WEIGHTS: IRiskWeights = {
  latencyWeight: 0.4,
  errorWeight: 0.35,
  burnWeight: 0.25,
};

export const ENDPOINT_SLO: Record<string, { latencyTargetMs: number; errorRateTarget: number }> = {
  "/api/checkout": { latencyTargetMs: 180, errorRateTarget: 0.01 },
  "/api/payments": { latencyTargetMs: 220, errorRateTarget: 0.015 },
  "/api/search": { latencyTargetMs: 120, errorRateTarget: 0.02 },
};
