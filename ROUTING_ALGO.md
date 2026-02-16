# Routing Algorithm v2

## Overview

Two-layer model selection: **Registry** (all viable models from AA API) and **Shortlist** (~35-40 models eligible for routing chains). Only shortlisted models appear in `config/routing.json`.

## Model Selection Pipeline

### Layer 1: Registry (`models.json`)

All models from AA API that pass hard filters:
- Has pricing (input + output per 1M tokens)
- Has intelligence index
- Intelligence >= 15 (MIN_INTELLIGENCE_FLOOR)

### Layer 2: Shortlist (6 stages, run in order)

| Stage | Name | Criteria | Always shortlisted? |
|-------|------|----------|-------------------|
| 1 | Pareto frontier | On cost-intelligence Pareto frontier | Yes |
| 2 | Frontier models | Top 15 by intelligence | Yes |
| 3 | Cheap utility | Cost <= $0.50, intel >= 20 | Yes |
| 4 | Provider diversity | Best model per unrepresented provider | Yes |
| 5 | Variant dedup | Max 3 per family (highest-intel, best cost-eff, specialized) | Prunes within shortlist |
| 6 | Provider cap | Max 5 per provider | Prunes within shortlist |

Family = provider + longest common slug prefix (e.g., `OpenAI:gpt-5` groups gpt-5, gpt-5-2, gpt-5-mini).

## Tier Thresholds (fixed, not auto-calibrated)

| Tier | Intent | Intel Floor | Cost Ceiling | Math Floor |
|------|--------|-------------|-------------|-----------|
| simple | Cheapest possible | >= 15 | <= $0.50/M | - |
| medium | Balanced cost/quality | >= 35 | <= $2.00/M | - |
| complex | High quality, cost-conscious | >= 40 | <= $5.00/M | - |
| reasoning | Math/logic specialization | >= 40 | <= $5.00/M | >= 50 |
| premium | Frontier, best available | >= 45 | No cap | - |

Premium tier additionally requires being in the top 15 by intelligence.

## Ranking Strategy Per Tier

| Tier | Strategy | Rationale |
|------|----------|-----------|
| simple | Cost ascending | Minimize spend on trivial tasks |
| medium | Cost-efficiency (intel/$), Pareto first | Balance quality and cost |
| complex | Intelligence descending, then cost-eff | Quality matters, don't overspend |
| reasoning | Math index descending, then intelligence | Specialized capability first |
| premium | Intelligence descending only | Best model wins, cost irrelevant |

## Provider Diversity Constraint

After ranking, enforce in fallback chains:
- Primary: unconstrained (best model wins)
- First fallback: MUST be different provider than primary
- No more than 2 consecutive models from the same provider

## Chain Length

- Primary: 1 model
- Fallback: up to 4 models
- Total per tier: 5

## Orchestrator

Declared in `routing.json`, not executed by the tracker:

```jsonc
{
  "orchestrator": {
    "model": "<highest-intelligence model>",
    "fallback": "<highest-intelligence model from different provider>"
  }
}
```

Runtime behavior (delegation, subtask routing, synthesis) is out of scope for the tracker.

## Files

- `src/tracker/config.ts` -- Constants: thresholds, chain length, provider caps
- `src/tracker/types.ts` -- ShortlistReason, Orchestrator, ShortlistResult
- `src/tracker/frontier.ts` -- Pareto, scatter, static thresholds
- `src/tracker/rules.ts` -- Shortlist pipeline, tier ranking, provider diversity, orchestrator
- `src/tracker/index.ts` -- Pipeline orchestration
- `src/tracker.test.ts` -- 38 tests covering all stages
