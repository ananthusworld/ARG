# Autonomous Reliability Guard (ARG) - TypeScript Reference Implementation

A minimal production-style autonomous SRE control loop built with TypeScript/Node.js.

## Architecture

```
[API Metrics / Logs]
        ↓
[Metrics Collector]
        ↓
[Reliability Brain]
        ↓
[Decision Engine]
        ↓
[Action Controller]
        ↓
[Feature Flags / Traffic / Rollbacks]
        ↓
[Monitoring / Verification]
```

Closed-loop lifecycle per cycle:

`System → Measure → Analyze → Decide → Act → Verify → Learn → Repeat`

---

## Folder Structure

```
src/
  config/
    defaults.ts                  # loop/runtime defaults and SLO targets
  core/
    orchestrator.ts              # main closed-loop controller and graceful shutdown
  interfaces/
    contracts.ts                 # interfaces + strongly-typed contracts for all layers
  layers/
    metrics-collector.ts         # Signal layer, provider simulation, baseline/deviation
    reliability-brain.ts         # Analytical layer, risk model + SLO/impact prediction
    decision-engine.ts           # Policy layer, risk->strategy mapping + execution mode
    action-controller.ts         # Execution layer, mitigations + post-action verification
    validation-learning.ts       # Feedback layer, outcomes + adaptive weight tuning
  utils/
    logger.ts                    # structured JSON logging helper
  main.ts                        # wiring/bootstrap entrypoint
```

---

## How to Run

```bash
npm install
npm run build
npm start
```

Environment variables:

- `ARG_MODE=suggest|auto` (default: `auto`)
- `ARG_LOOP_INTERVAL_MS=<number>` (default: `5000`)
- `ARG_MAX_ITERATIONS=<number>` (default: `8`)

---

## Risk Score Model

The Reliability Brain computes risk in 0-100 scale using weighted normalized signals:

```text
risk = 100 * [
  (latency_weight * normalized_latency_deviation)
+ (error_weight   * normalized_error_rate)
+ (burn_weight    * normalized_slo_burn_rate)
]
```

Default weights:

- latency: `0.40`
- error: `0.35`
- burn: `0.25`

Additional correlation signal (cross-metric behavior, saturation patterns) is blended in to improve predictive quality before hard alert thresholds are crossed.

---

## Example Execution Flow (One Cycle)

1. **Measure**: `MetricsCollector` pulls synthetic metrics from SentinelOne and Dynatrace adapters.
2. **Analyze**: `ReliabilityBrain` computes deviations, risk score, SLO status, impact forecast.
3. **Decide**: `DecisionEngine` maps risk to policy strategy:
   - `0–30`: Monitor
   - `31–60`: Alert & Scale
   - `61–80`: Traffic shift
   - `81–100`: Rollback/Disable feature
4. **Act**: `ActionController` executes (or suggests) mitigation and verifies post-action SLO posture.
5. **Learn**: `ValidationAndLearning` records outcomes, tracks false positives, and recommends weight updates.
6. **Repeat**: Orchestrator sleeps for configured interval and starts next cycle.

---

## Example Structured Logs (JSON)

```json
{"timestamp":"2026-02-26T12:00:00.000Z","level":"INFO","event":"arg_loop_start","intervalMs":5000,"maxIterations":8,"mode":"auto"}
{"timestamp":"2026-02-26T12:00:00.002Z","level":"INFO","event":"metrics_collected","endpoints":["/api/checkout","/api/payments","/api/search"],"sampleCount":3}
{"timestamp":"2026-02-26T12:00:00.005Z","level":"INFO","event":"action_result","endpoint":"/api/checkout","strategy":"traffic_shift","executed":true,"success":true,"actions":["shift_traffic_30_percent","enable_retry_throttle"],"verification":{"sloRestored":true,"postActionLatencyMs":148.35,"postActionErrorRate":0.0131,"postActionBurnRate":1.11}}
{"timestamp":"2026-02-26T12:00:00.008Z","level":"INFO","event":"weight_adjustment_suggested","latencyWeight":0.38,"errorWeight":0.33,"burnWeight":0.29}
```

---

## Design Notes

- **SOLID-friendly separation**: each layer has explicit interfaces and independent implementations.
- **Extensible integrations**: monitoring providers are abstracted behind provider interfaces, enabling real SentinelOne/Dynatrace adapters.
- **Cloud-native ready**: stateless process behavior except in-memory historical window (replaceable with datastore).
- **Safe operations**: supports both policy suggestion mode and automatic controlled execution mode.
- **Auditability**: all key transitions and actions are logged as structured JSON.
