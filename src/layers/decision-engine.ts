import {
  BusinessImpact,
  ExecutionMode,
  IActionPlan,
  IDecisionEngine,
  IRiskAssessment,
  MitigationStrategy,
} from "../interfaces/contracts";

export class DecisionEngine implements IDecisionEngine {
  constructor(private readonly mode: ExecutionMode) {}

  async decide(assessments: IRiskAssessment[]): Promise<IActionPlan[]> {
    return assessments.map((assessment) => {
      const strategy = this.strategyForRisk(assessment.riskScore);
      const requireApproval = this.requiresApproval(strategy, assessment.predictedCustomerImpact);
      const shouldExecute = this.mode === "auto" && !requireApproval && strategy !== "monitor";

      return {
        endpoint: assessment.endpoint,
        strategy,
        mode: this.mode,
        businessImpact: assessment.predictedCustomerImpact,
        requireApproval,
        shouldExecute,
        rationale: this.buildRationale(assessment, strategy),
      };
    });
  }

  private strategyForRisk(riskScore: number): MitigationStrategy {
    if (riskScore <= 30) return "monitor";
    if (riskScore <= 60) return "alert_and_scale";
    if (riskScore <= 80) return "traffic_shift";
    return "rollback_disable_feature";
  }

  private requiresApproval(strategy: MitigationStrategy, impact: BusinessImpact): boolean {
    if (strategy === "rollback_disable_feature") return impact !== "critical";
    return false;
  }

  private buildRationale(assessment: IRiskAssessment, strategy: MitigationStrategy): string {
    return `risk=${assessment.riskScore},impact=${assessment.predictedCustomerImpact},strategy=${strategy},signals=${assessment.reasons.join("|")}`;
  }
}
