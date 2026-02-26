import { DEFAULT_LOOP_CONFIG, DEFAULT_RISK_WEIGHTS, ENDPOINT_SLO } from "./config/defaults";
import { AutonomousReliabilityController } from "./core/orchestrator";
import { ActionController } from "./layers/action-controller";
import { DecisionEngine } from "./layers/decision-engine";
import { MetricsCollector } from "./layers/metrics-collector";
import { ReliabilityBrain } from "./layers/reliability-brain";
import { ValidationAndLearning } from "./layers/validation-learning";
import { JsonLogger } from "./utils/logger";

async function bootstrap(): Promise<void> {
  const logger = new JsonLogger();
  const endpoints = Object.keys(ENDPOINT_SLO);

  const collector = new MetricsCollector(endpoints, logger);
  const brain = new ReliabilityBrain(DEFAULT_RISK_WEIGHTS);
  const decision = new DecisionEngine(DEFAULT_LOOP_CONFIG.mode);
  const action = new ActionController(logger);
  const learning = new ValidationAndLearning(logger);

  const orchestrator = new AutonomousReliabilityController(
    DEFAULT_LOOP_CONFIG,
    collector,
    brain,
    decision,
    action,
    learning,
    logger,
  );

  await orchestrator.run();
}

bootstrap().catch((error: unknown) => {
  const err = error instanceof Error ? { message: error.message, stack: error.stack } : { error: String(error) };
  process.stderr.write(`${JSON.stringify({ timestamp: new Date().toISOString(), level: "ERROR", event: "arg_crash", ...err })}\n`);
  process.exitCode = 1;
});
