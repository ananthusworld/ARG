import {
  IActionController,
  IDecisionEngine,
  ILoopConfig,
  IMetricsCollector,
  IReliabilityBrain,
  IValidationAndLearning,
} from "../interfaces/contracts";
import { JsonLogger } from "../utils/logger";

export class AutonomousReliabilityController {
  private isRunning = false;
  private iterations = 0;

  constructor(
    private readonly config: ILoopConfig,
    private readonly collector: IMetricsCollector,
    private readonly brain: IReliabilityBrain,
    private readonly decisionEngine: IDecisionEngine,
    private readonly actionController: IActionController,
    private readonly learning: IValidationAndLearning,
    private readonly logger: JsonLogger,
  ) {}

  async run(): Promise<void> {
    this.isRunning = true;
    this.registerShutdown();

    this.logger.info("arg_loop_start", {
      intervalMs: this.config.intervalMs,
      maxIterations: this.config.maxIterations,
      mode: this.config.mode,
    });

    while (this.isRunning) {
      this.iterations += 1;
      await this.tick();

      if (this.config.maxIterations && this.iterations >= this.config.maxIterations) {
        this.logger.info("arg_loop_complete", { iterations: this.iterations });
        this.stop();
      }

      if (this.isRunning) {
        await this.sleep(this.config.intervalMs);
      }
    }
  }

  stop(): void {
    this.isRunning = false;
  }

  private async tick(): Promise<void> {
    this.logger.info("arg_cycle", {
      step: "system_measure_analyze_decide_act_verify_learn_repeat",
      iteration: this.iterations,
    });

    const metrics = await this.collector.collect();
    const deviations = this.collector.getDeviations();
    const assessments = await this.brain.analyze(metrics, deviations);
    const plans = await this.decisionEngine.decide(assessments);
    const results = await this.actionController.execute(plans, metrics);
    await this.learning.learn(assessments, results);

    const suggestedWeights = this.learning.getSuggestedWeights();
    if (suggestedWeights) {
      this.brain.setWeights(suggestedWeights);
      this.logger.info("risk_weights_updated", suggestedWeights as unknown as Record<string, unknown>);
    }
  }

  private registerShutdown(): void {
    const handleShutdown = (signal: string): void => {
      this.logger.warn("graceful_shutdown_initiated", { signal, iterations: this.iterations });
      this.stop();
    };

    process.once("SIGINT", () => handleShutdown("SIGINT"));
    process.once("SIGTERM", () => handleShutdown("SIGTERM"));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
