import { IActionController, IActionPlan, IActionResult, IServiceMetric } from "../interfaces/contracts";
import { JsonLogger } from "../utils/logger";

export class ActionController implements IActionController {
  constructor(private readonly logger: JsonLogger) {}

  async execute(plans: IActionPlan[], metrics: IServiceMetric[]): Promise<IActionResult[]> {
    const metricsByEndpoint = new Map(metrics.map((m) => [m.endpoint, m]));

    const results: IActionResult[] = [];

    for (const plan of plans) {
      const current = metricsByEndpoint.get(plan.endpoint);
      if (!current) continue;

      const actions = this.actionsFor(plan.strategy);
      const executed = plan.shouldExecute;
      const success = executed ? Math.random() > 0.15 : false;

      const verification = this.verifyAfterAction(current, plan.strategy, success, executed);
      const result: IActionResult = {
        endpoint: plan.endpoint,
        strategy: plan.strategy,
        executed,
        success,
        actions,
        verification,
      };

      this.logger.info("action_result", result as unknown as Record<string, unknown>);
      results.push(result);
    }

    return results;
  }

  private actionsFor(strategy: IActionPlan["strategy"]): string[] {
    switch (strategy) {
      case "monitor":
        return ["increase_observability", "keep_watch"];
      case "alert_and_scale":
        return ["emit_alert", "scale_out_replicas"];
      case "traffic_shift":
        return ["shift_traffic_30_percent", "enable_retry_throttle"];
      case "rollback_disable_feature":
        return ["disable_feature_flag", "rollback_canary"];
      default:
        return ["noop"];
    }
  }

  private verifyAfterAction(
    metric: IServiceMetric,
    strategy: IActionPlan["strategy"],
    success: boolean,
    executed: boolean,
  ): IActionResult["verification"] {
    const multiplier = !executed ? 1 : success ? 0.72 : 1.15;
    const strategyBoost = strategy === "rollback_disable_feature" ? 0.9 : 1;

    const postActionLatencyMs = Math.max(20, metric.latencyMs * multiplier * strategyBoost);
    const postActionErrorRate = Math.max(0, metric.errorRate * multiplier * strategyBoost);
    const postActionBurnRate = Math.max(0.2, metric.sloBurnRate * multiplier * strategyBoost);

    return {
      sloRestored: postActionLatencyMs < 240 && postActionErrorRate < 0.025 && postActionBurnRate < 1.3,
      postActionLatencyMs: Number(postActionLatencyMs.toFixed(2)),
      postActionErrorRate: Number(postActionErrorRate.toFixed(4)),
      postActionBurnRate: Number(postActionBurnRate.toFixed(2)),
    };
  }
}
