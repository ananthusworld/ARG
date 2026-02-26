import {
  IActionResult,
  IIncidentRecord,
  IRiskAssessment,
  IRiskWeights,
  IValidationAndLearning,
} from "../interfaces/contracts";
import { JsonLogger } from "../utils/logger";

/**
 * Feedback layer tracks outcomes and gradually tunes weight recommendations.
 * Keeps model intentionally simple and deterministic for auditability.
 */
export class ValidationAndLearning implements IValidationAndLearning {
  private readonly records: IIncidentRecord[] = [];
  private suggestedWeights: IRiskWeights | null = null;

  constructor(private readonly logger: JsonLogger) {}

  async learn(assessments: IRiskAssessment[], results: IActionResult[]): Promise<void> {
    const resultMap = new Map(results.map((r) => [r.endpoint, r]));

    for (const assessment of assessments) {
      const result = resultMap.get(assessment.endpoint);
      const executed = result?.executed ?? false;
      const success = result?.success ?? false;

      const record: IIncidentRecord = {
        timestamp: new Date().toISOString(),
        endpoint: assessment.endpoint,
        riskScore: assessment.riskScore,
        predictedImpact: assessment.predictedCustomerImpact,
        strategy: result?.strategy ?? "monitor",
        executed,
        success,
        falsePositive: !executed && assessment.riskScore > 70,
      };

      this.records.push(record);
      this.logger.info("incident_record", record as unknown as Record<string, unknown>);
    }

    this.tuneWeights(assessments, results);
  }

  getIncidentRecords(): IIncidentRecord[] {
    return [...this.records];
  }

  getSuggestedWeights(): IRiskWeights | null {
    return this.suggestedWeights;
  }

  private tuneWeights(assessments: IRiskAssessment[], results: IActionResult[]): void {
    const highRisk = assessments.filter((a) => a.riskScore >= 65).length;
    const successfulMitigations = results.filter((r) => r.executed && r.success).length;
    const unsuccessful = results.filter((r) => r.executed && !r.success).length;

    if (highRisk === 0) {
      this.suggestedWeights = null;
      return;
    }

    const errorBias = unsuccessful > successfulMitigations ? 0.05 : -0.02;
    const burnBias = successfulMitigations > 0 ? 0.02 : 0;

    const latencyWeight = this.clamp(0.4 - burnBias, 0.25, 0.55);
    const errorWeight = this.clamp(0.35 + errorBias, 0.2, 0.55);
    const burnWeight = this.clamp(1 - latencyWeight - errorWeight, 0.15, 0.45);

    this.suggestedWeights = {
      latencyWeight,
      errorWeight,
      burnWeight,
    };

    this.logger.info("weight_adjustment_suggested", this.suggestedWeights as unknown as Record<string, unknown>);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, Number(value.toFixed(3))));
  }
}
