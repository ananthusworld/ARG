# Autonomous Reliability Guard (ARG) Architecture

## End-to-End Flow

```mermaid
flowchart LR
    A[API Metrics / Logs]
    B[Metrics Collector]
    C[Reliability Brain]
    D[Decision Engine]
    E[Action Controller]
    F[Feature Flags / Traffic / Rollbacks]
    G[Monitoring / Verification]

    A --> B --> C --> D --> E --> F --> G
    G --> B
```

## Continuous ARG Loop

ARG runs as a closed-loop system:

1. **System**
2. **Measure**
3. **Analyze**
4. **Decide**
5. **Act**
6. **Verify**
7. **Learn**
8. **Repeat**

## 1) Metrics Collector (Signal Layer)

**Responsibilities**
- Pull latency, error rate, and related reliability metrics from SentinelOne and Dynatrace.
- Persist historical telemetry for baseline and trend comparison.

**Key outputs**
- Time-windowed KPI streams (e.g., p95/p99 latency, error %, saturation).
- Baseline snapshots for anomaly and drift detection.

## 2) Reliability Brain (Analytical Layer)

**Responsibilities**
- Perform correlation analysis across services, endpoints, and recent changes.
- Calculate a **Reliability Risk Score** per scope (service/endpoint/tenant).
- Track endpoint-level SLO attainment and burn rates.
- Predict customer pain ahead of static alert thresholds.

**Key outputs**
- Ranked risk candidates with causal signals.
- Forecasted SLO breach probability.

## 3) Decision Engine (Policy Layer)

**Responsibilities**
- Map reliability risk levels to mitigation playbooks.
- Weight recommended actions by business impact and blast radius.
- Suggest or automatically execute controlled actions, depending on policy.

**Key outputs**
- Action plans with confidence score and guardrails.
- Human-approval requirement flag when policy demands it.

## 4) Action Controller (Execution Layer)

**Responsibilities**
- Execute automated mitigations:
  - Disable failing feature flags.
  - Shift traffic and/or apply retry throttling.
  - Roll back canary deployments.
- Verify post-action SLO and KPI recovery.
- Log prevention events as incident/postmortem artifacts.

**Key outputs**
- Action execution results and rollback traces.
- Post-action verification reports.

## 5) Validation & Learning (Feedback Layer)

**Responsibilities**
- Store action outcomes into an ML model and/or deterministic rule set.
- Continuously improve prediction and policy quality.
- Log every predicted incident, selected action, and outcome.
- Reuse these outcomes for future risk prediction.

**Key outputs**
- Updated model/rule parameters.
- Historical reliability knowledge base for future decisioning.

## Suggested Data Contracts (Minimal)

### Risk Event

```json
{
  "timestamp": "2026-02-26T00:00:00Z",
  "service": "checkout-api",
  "endpoint": "POST /orders",
  "risk_score": 0.87,
  "slo_burn_rate": 2.3,
  "drivers": ["error_rate_spike", "db_latency_regression"],
  "predicted_customer_impact": "high"
}
```

### Action Decision

```json
{
  "risk_event_id": "evt_123",
  "recommended_action": "disable_feature_flag",
  "target": "new-pricing-engine",
  "confidence": 0.91,
  "requires_human_approval": false,
  "expected_recovery_minutes": 8
}
```

### Verification Outcome

```json
{
  "action_id": "act_456",
  "status": "success",
  "post_action_error_rate": 0.3,
  "post_action_p95_latency_ms": 140,
  "slo_restored": true,
  "lessons": ["canary_guardrail_threshold_tightened"]
}
```
