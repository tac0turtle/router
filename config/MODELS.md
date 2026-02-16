# Model Configuration — 2026-02-16

Data sourced from [Artificial Analysis](https://artificialanalysis.ai/).

221 models evaluated, 11 on Pareto frontier, 63 shortlisted for routing.

Shortlisted models are eligible for routing chains.
Fixed tier thresholds (v2): not auto-calibrated from data distribution.

## simple (cost <= $0.5/M, intel >= 15)

### simple

| Model | Provider | Blended $/M | Intel | Code | Math | Tok/s | Pareto | Shortlisted |
|-------|----------|------------|-------|------|------|-------|--------|-------------|
| devstral-2 | Mistral | $0.000 | 22 | 23.7 | 36.7 | 74 | yes | yes |
| devstral-small-2 | Mistral | $0.000 | 19.3 | 20.7 | 34.3 | 198 |  |  |
| deepseek-r1-qwen3-8b | DeepSeek | $0.000 | 16.4 | 7.8 | 63.7 | 0 |  |  |
| falcon-h1r-7b | TII UAE | $0.000 | 15.8 | 9.8 | 80 | 0 |  | yes |
| solar-open-100b-reasoning | Upstage | $0.000 | 21.6 | 10.5 | - | 0 |  | yes |
| llama-3-3-nemotron-super-49b-reasoning | NVIDIA | $0.000 | 18.5 | 9.4 | 54.7 | 0 |  |  |
| step3-vl-10b | StepFun | $0.000 | 15.4 | 13.9 | - | 0 |  | yes |
| k-exaone | LG AI Research | $0.000 | 32.1 | 27 | 90.3 | 129 | yes | yes |
| k-exaone-non-reasoning | LG AI Research | $0.000 | 23 | 13.5 | 44 | 87 |  | yes |
| ernie-5-0-thinking-preview | Baidu | $0.000 | 29.1 | 29.2 | 85 | 0 |  | yes |
| motif-2-12-7b | Motif Technologies | $0.000 | 19.1 | 11.9 | 80.3 | 0 |  | yes |
| k2-v2 | MBZUAI Institute of Foundation Models | $0.000 | 20.7 | 16.1 | 78.3 | 0 |  | yes |
| k2-think-v2 | MBZUAI Institute of Foundation Models | $0.000 | 24.5 | 15.5 | - | 0 |  | yes |
| k2-v2-medium | MBZUAI Institute of Foundation Models | $0.000 | 18.7 | 14 | 64.7 | 0 |  | yes |
| mi-dm-k-2-5-pro-dec28 | Korea Telecom | $0.000 | 23 | 12.6 | 76.7 | 0 |  | yes |
| hyperclova-x-seed-think-32b | Naver | $0.000 | 23.7 | 17.5 | 59 | 0 |  | yes |
| glm-5-non-reasoning | Z AI | $0.000 | 40.5 | 39 | - | 0 | yes | yes |
| apriel-v1-6-15b-thinker | ServiceNow | $0.000 | 27.5 | 22 | 88 | 144 |  | yes |
| qwen3-4b-2507-instruct-reasoning | Alibaba | $0.000 | 18.6 | 9.5 | 82.7 | 0 |  |  |
| ring-1t | InclusionAI | $0.000 | 22.5 | 16.8 | 89.3 | 0 |  | yes |
| ling-1t | InclusionAI | $0.000 | 19 | 18.8 | 71.3 | 0 |  | yes |
| doubao-seed-code | ByteDance Seed | $0.000 | 33.5 | 31.3 | 79.3 | 0 |  | yes |
| o1-mini | OpenAI | $0.000 | 20.4 | - | - | 0 |  |  |
| gpt-4-5 | OpenAI | $0.000 | 20 | - | - | 0 |  |  |
| gemini-2-0-pro-experimental-02-05 | Google | $0.000 | 18.1 | 25.5 | - | 0 |  |  |
| gemini-2-0-flash-experimental | Google | $0.000 | 16.8 | - | - | 0 |  |  |
| gemini-1-5-pro | Google | $0.000 | 16 | 23.6 | - | 0 |  |  |
| gemini-2-0-flash-thinking-exp-0121 | Google | $0.000 | 19.6 | 24.1 | - | 0 |  |  |
| gemini-2-5-flash-04-2025 | Google | $0.000 | 17.8 | - | - | 0 |  |  |
| gemini-2-5-flash-reasoning-04-2025 | Google | $0.000 | 24.3 | - | - | 0 |  | yes |
| gemini-2-5-pro-03-25 | Google | $0.000 | 30.3 | 46.7 | - | 0 |  | yes |
| deepseek-r1-distill-qwen-14b | DeepSeek | $0.000 | 15.8 | - | 55.7 | 0 |  |  |
| sonar-reasoning-pro | Perplexity | $0.000 | 24.6 | - | - | 0 |  | yes |
| sonar-reasoning | Perplexity | $0.000 | 17.9 | - | - | 0 |  | yes |
| grok-3-reasoning | xAI | $0.000 | 21.6 | - | - | 0 |  | yes |
| solar-pro-2-preview-reasoning | Upstage | $0.000 | 18.8 | - | - | 0 |  | yes |
| solar-pro-2-preview | Upstage | $0.000 | 16 | - | - | 0 |  |  |
| minimax-m1-40k | MiniMax | $0.000 | 20.9 | 14.1 | 13.7 | 0 |  | yes |
| apriel-v1-5-15b-thinker | ServiceNow | $0.000 | 28.3 | 18.7 | 87.5 | 147 |  | yes |
| qwen2-5-72b-instruct | Alibaba | $0.000 | 15.6 | 11.9 | 14 | 46 |  |  |
| mimo-v2-0206 | Xiaomi | $0.150 | 41.4 | 33.5 | - | 169 | yes | yes |
| mimo-v2-flash-reasoning | Xiaomi | $0.150 | 39.2 | 31.8 | 96.3 | 175 |  | yes |
| gpt-oss-20b | OpenAI | $0.103 | 24.5 | 18.5 | 89.3 | 293 |  | yes |
| nvidia-nemotron-3-nano-30b-a3b-reasoning | NVIDIA | $0.105 | 24.3 | 19 | 91 | 198 |  | yes |
| mimo-v2-flash | Xiaomi | $0.150 | 30.6 | 25.8 | 67.7 | 151 |  | yes |
| gpt-oss-20b-low | OpenAI | $0.103 | 20.8 | 14.4 | 62.3 | 309 |  |  |
| glm-4-7-flash | Z AI | $0.153 | 30.1 | 25.9 | - | 52 |  |  |
| gpt-5-nano | OpenAI | $0.138 | 26.7 | 20.3 | 83.7 | 146 |  |  |
| gpt-5-nano-medium | OpenAI | $0.138 | 25.7 | 22.9 | 78.3 | 131 |  |  |
| glm-4-7-flash-non-reasoning | Z AI | $0.153 | 21.5 | 11 | - | 0 |  |  |
| grok-4-1-fast-reasoning | xAI | $0.275 | 38.5 | 30.9 | 89.3 | 179 |  | yes |
| deepseek-v3-2-reasoning | DeepSeek | $0.315 | 41.6 | 36.7 | 92 | 47 | yes | yes |
| grok-4-fast-reasoning | xAI | $0.275 | 34.9 | 27.4 | 89.7 | 155 |  |  |
| gpt-oss-120b | OpenAI | $0.262 | 33.3 | 28.6 | 93.4 | 320 |  | yes |
| gemini-2-5-flash-lite-preview-09-2025-reasoning | Google | $0.175 | 21.6 | 18.1 | 68.7 | 450 |  |  |
| devstral-small-2505 | Mistral | $0.150 | 18 | 12.2 | - | 0 |  |  |
| QwQ-32B-Preview | Alibaba | $0.135 | 15.2 | - | - | 56 |  |  |
| gemini-2-5-flash-lite-preview-09-2025 | Google | $0.175 | 19.4 | 14.5 | 46.7 | 335 |  |  |
| llama-nemotron-super-49b-v1-5-reasoning | NVIDIA | $0.175 | 18.6 | 15.2 | 76.7 | 76 |  | yes |
| deepseek-v3-2-reasoning-0925 | DeepSeek | $0.315 | 32.9 | 33.3 | 87.7 | 48 |  |  |
| deepseek-v3-2 | DeepSeek | $0.315 | 32.1 | 34.6 | 59 | 48 |  |  |
| devstral-small | Mistral | $0.150 | 15.2 | 12.1 | 29.3 | 235 |  |  |
| mistral-small-3-2 | Mistral | $0.150 | 15 | 13.3 | 27 | 117 |  |  |
| gemini-2-5-flash-lite-reasoning | Google | $0.175 | 17.4 | 9.5 | 53.3 | 432 |  |  |
| gpt-oss-120b-low | OpenAI | $0.261 | 23.9 | 15.5 | 66.7 | 322 |  | yes |
| grok-3-mini-reasoning | xAI | $0.350 | 32 | 25.2 | 84.7 | 194 |  |  |
| deepseek-v3-2-0925 | DeepSeek | $0.315 | 28.3 | 30 | 57.7 | 48 |  |  |
| grok-4-1-fast | xAI | $0.275 | 23.5 | 19.5 | 34.3 | 171 |  |  |
| seed-oss-36b-instruct | ByteDance Seed | $0.300 | 25 | 16.7 | 84.7 | 32 |  | yes |
| grok-4-fast | xAI | $0.275 | 22.6 | 19 | 41.3 | 158 |  |  |
| hermes-4-llama-3-1-70b-reasoning | Nous Research | $0.198 | 16 | 14.4 | 68.7 | 84 |  |  |
| deepseek-v3-2-speciale | DeepSeek | $0.425 | 34.1 | 37.9 | 96.7 | 0 |  | yes |
| ministral-3-14b | Mistral | $0.200 | 16 | 10.9 | 30 | 141 |  |  |
| gemini-2-0-flash | Google | $0.262 | 18.5 | 13.6 | 21.7 | 0 |  |  |
| deepseek-r1-distill-qwen-32b | DeepSeek | $0.270 | 17.2 | - | 63 | 58 |  |  |
| ling-flash-2-0 | InclusionAI | $0.247 | 15.5 | 16.7 | 65.3 | 59 |  |  |
| qwen3-coder-next | Alibaba | $0.450 | 28.1 | 22.9 | - | 125 |  | yes |
| glm-4-5-air | Z AI | $0.425 | 23.2 | 23.8 | 80.7 | 108 |  |  |
| glm-4-6v-reasoning | Z AI | $0.450 | 23.5 | 19.7 | 85.3 | 77 |  |  |
| intellect-3 | Prime Intellect | $0.425 | 22.1 | 19.1 | 88 | 87 |  | yes |
| qwen3-vl-30b-a3b-instruct | Alibaba | $0.350 | 16 | 14.3 | 72.3 | 105 |  |  |
| qwen3-30b-a3b-2507 | Alibaba | $0.350 | 15 | 14.2 | 66.3 | 62 |  |  |
| qwq-32b | Alibaba | $0.473 | 19.7 | - | 29 | 29 |  |  |
| llama-4-maverick | Meta | $0.445 | 18.3 | 15.6 | 19.3 | 127 |  | yes |
| glm-4-6v | Z AI | $0.450 | 17.1 | 11.1 | 26.3 | 37 |  |  |
| qwen3-omni-30b-a3b-reasoning | Alibaba | $0.430 | 15.6 | 12.7 | 74 | 97 |  |  |

## medium (cost <= $2/M, intel >= 35)

### medium

| Model | Provider | Blended $/M | Intel | Code | Math | Tok/s | Pareto | Shortlisted |
|-------|----------|------------|-------|------|------|-------|--------|-------------|
| glm-5-non-reasoning | Z AI | $0.000 | 40.5 | 39 | - | 0 | yes | yes |
| mimo-v2-0206 | Xiaomi | $0.150 | 41.4 | 33.5 | - | 169 | yes | yes |
| mimo-v2-flash-reasoning | Xiaomi | $0.150 | 39.2 | 31.8 | 96.3 | 175 |  | yes |
| grok-4-1-fast-reasoning | xAI | $0.275 | 38.5 | 30.9 | 89.3 | 179 |  | yes |
| deepseek-v3-2-reasoning | DeepSeek | $0.315 | 41.6 | 36.7 | 92 | 47 | yes | yes |
| minimax-m2-5 | MiniMax | $0.525 | 42 | 37.4 | - | 57 | yes | yes |
| minimax-m2-1 | MiniMax | $0.525 | 39.5 | 32.8 | 82.7 | 64 |  | yes |
| kat-coder-pro-v1 | KwaiKAT | $0.525 | 36.1 | 18.3 | 94.7 | 59 |  | yes |
| minimax-m2 | MiniMax | $0.525 | 36 | 29.2 | 78.3 | 50 |  |  |
| gpt-5-mini | OpenAI | $0.688 | 41 | 35.3 | 90.7 | 129 |  |  |
| gpt-5-mini-medium | OpenAI | $0.688 | 38.8 | 32.9 | 85 | 123 |  |  |
| gpt-5-1-codex-mini | OpenAI | $0.688 | 38.5 | 36.4 | 91.7 | 152 |  |  |
| glm-4-7 | Z AI | $0.950 | 42 | 36.3 | 95 | 135 |  | yes |
| gemini-3-flash-reasoning | Google | $1.125 | 46.4 | 42.6 | 97 | 209 | yes |  |
| kimi-k2-5 | Kimi | $1.200 | 46.7 | 39.5 | - | 46 | yes | yes |
| kimi-k2-thinking | Kimi | $1.075 | 40.7 | 34.8 | 94.7 | 84 |  | yes |
| glm-5 | Z AI | $1.550 | 49.6 | 44.2 | - | 76 | yes | yes |
| gemini-3-flash | Google | $1.125 | 35.1 | 37.8 | 55.7 | 172 |  |  |
| kimi-k2-5-non-reasoning | Kimi | $1.200 | 37.2 | 25.8 | - | 40 |  |  |
| claude-4-5-haiku-reasoning | Anthropic | $2.000 | 37 | 32.6 | 83.7 | 109 |  |  |

## complex (cost <= $5/M, intel >= 40)

### complex

| Model | Provider | Blended $/M | Intel | Code | Math | Tok/s | Pareto | Shortlisted |
|-------|----------|------------|-------|------|------|-------|--------|-------------|
| glm-5-non-reasoning | Z AI | $0.000 | 40.5 | 39 | - | 0 | yes | yes |
| mimo-v2-0206 | Xiaomi | $0.150 | 41.4 | 33.5 | - | 169 | yes | yes |
| deepseek-v3-2-reasoning | DeepSeek | $0.315 | 41.6 | 36.7 | 92 | 47 | yes | yes |
| minimax-m2-5 | MiniMax | $0.525 | 42 | 37.4 | - | 57 | yes | yes |
| gpt-5-mini | OpenAI | $0.688 | 41 | 35.3 | 90.7 | 129 |  |  |
| glm-4-7 | Z AI | $0.950 | 42 | 36.3 | 95 | 135 |  | yes |
| gemini-3-flash-reasoning | Google | $1.125 | 46.4 | 42.6 | 97 | 209 | yes |  |
| kimi-k2-5 | Kimi | $1.200 | 46.7 | 39.5 | - | 46 | yes | yes |
| kimi-k2-thinking | Kimi | $1.075 | 40.7 | 34.8 | 94.7 | 84 |  | yes |
| glm-5 | Z AI | $1.550 | 49.6 | 44.2 | - | 76 | yes | yes |
| gpt-5-1 | OpenAI | $3.438 | 47.6 | 44.7 | 94 | 117 |  |  |
| gpt-5 | OpenAI | $3.438 | 44.6 | 36 | 94.3 | 86 |  |  |
| gpt-5-codex | OpenAI | $3.438 | 44.5 | 38.9 | 98.7 | 367 |  | yes |
| gpt-5-1-codex | OpenAI | $3.438 | 42.2 | 36.6 | 95.7 | 180 |  |  |
| gpt-5-medium | OpenAI | $3.438 | 41.8 | 39 | 91.7 | 92 |  |  |
| gemini-3-pro | Google | $4.500 | 48.4 | 46.5 | 95.7 | 134 |  | yes |
| gpt-5-2 | OpenAI | $4.813 | 51.2 | 48.7 | 99 | 98 | yes | yes |
| gpt-5-2-codex | OpenAI | $4.813 | 49 | 43 | - | 91 |  |  |
| gpt-5-2-medium | OpenAI | $4.813 | 46.6 | 44.2 | 96.7 | 0 |  |  |
| gemini-3-pro-low | Google | $4.500 | 41.1 | 39.4 | 86.7 | 132 |  |  |

## reasoning (cost <= $5/M, intel >= 40, math >= 50)

### reasoning

| Model | Provider | Blended $/M | Intel | Code | Math | Tok/s | Pareto | Shortlisted |
|-------|----------|------------|-------|------|------|-------|--------|-------------|
| deepseek-v3-2-reasoning | DeepSeek | $0.315 | 41.6 | 36.7 | 92 | 47 | yes | yes |
| gpt-5-mini | OpenAI | $0.688 | 41 | 35.3 | 90.7 | 129 |  |  |
| glm-4-7 | Z AI | $0.950 | 42 | 36.3 | 95 | 135 |  | yes |
| gemini-3-flash-reasoning | Google | $1.125 | 46.4 | 42.6 | 97 | 209 | yes |  |
| kimi-k2-thinking | Kimi | $1.075 | 40.7 | 34.8 | 94.7 | 84 |  | yes |
| gpt-5-1 | OpenAI | $3.438 | 47.6 | 44.7 | 94 | 117 |  |  |
| gpt-5 | OpenAI | $3.438 | 44.6 | 36 | 94.3 | 86 |  |  |
| gpt-5-codex | OpenAI | $3.438 | 44.5 | 38.9 | 98.7 | 367 |  | yes |
| gpt-5-1-codex | OpenAI | $3.438 | 42.2 | 36.6 | 95.7 | 180 |  |  |
| gpt-5-medium | OpenAI | $3.438 | 41.8 | 39 | 91.7 | 92 |  |  |
| gemini-3-pro | Google | $4.500 | 48.4 | 46.5 | 95.7 | 134 |  | yes |
| gpt-5-2 | OpenAI | $4.813 | 51.2 | 48.7 | 99 | 98 | yes | yes |
| gpt-5-2-medium | OpenAI | $4.813 | 46.6 | 44.2 | 96.7 | 0 |  |  |
| gemini-3-pro-low | Google | $4.500 | 41.1 | 39.4 | 86.7 | 132 |  |  |

## premium (intel >= 45)

### premium

| Model | Provider | Blended $/M | Intel | Code | Math | Tok/s | Pareto | Shortlisted |
|-------|----------|------------|-------|------|------|-------|--------|-------------|
| gemini-3-flash-reasoning | Google | $1.125 | 46.4 | 42.6 | 97 | 209 | yes |  |
| kimi-k2-5 | Kimi | $1.200 | 46.7 | 39.5 | - | 46 | yes | yes |
| glm-5 | Z AI | $1.550 | 49.6 | 44.2 | - | 76 | yes | yes |
| gpt-5-1 | OpenAI | $3.438 | 47.6 | 44.7 | 94 | 117 |  |  |
| gemini-3-pro | Google | $4.500 | 48.4 | 46.5 | 95.7 | 134 |  | yes |
| gpt-5-2 | OpenAI | $4.813 | 51.2 | 48.7 | 99 | 98 | yes | yes |
| gpt-5-2-codex | OpenAI | $4.813 | 49 | 43 | - | 91 |  |  |
| gpt-5-2-medium | OpenAI | $4.813 | 46.6 | 44.2 | 96.7 | 0 |  |  |
| claude-opus-4-6-adaptive | Anthropic | $10.000 | 53 | 48.1 | - | 65 | yes | yes |
| claude-opus-4-5-thinking | Anthropic | $10.000 | 49.7 | 47.8 | 91.3 | 80 |  | yes |
| claude-opus-4-6 | Anthropic | $10.000 | 46.4 | 47.6 | - | 0 |  | yes |

### unassigned

Models that don't meet any tier threshold:

- **deepseek-v3** (DeepSeek) — Intel: 16.4, Cost: $0.523/M
- **grok-code-fast-1** (xAI) — Intel: 28.7, Cost: $0.525/M
- **qwen3-vl-8b-reasoning** (Alibaba) — Intel: 16.6, Cost: $0.660/M
- **gpt-5-mini-minimal** (OpenAI) — Intel: 20.7, Cost: $0.688/M
- **exaone-4-0-32b-reasoning** (LG AI Research) — Intel: 16.6, Cost: $0.700/M [SHORTLISTED]
- **gpt-4-1-mini** (OpenAI) — Intel: 22.4, Cost: $0.700/M
- **deepseek-v3-1-terminus** (DeepSeek) — Intel: 28.4, Cost: $0.720/M
- **magistral-small-2509** (Mistral) — Intel: 18.1, Cost: $0.750/M
- **mistral-large-3** (Mistral) — Intel: 22.7, Cost: $0.750/M
- **qwen3-30b-a3b-2507-reasoning** (Alibaba) — Intel: 22.4, Cost: $0.750/M
- **qwen3-vl-30b-a3b-reasoning** (Alibaba) — Intel: 19.6, Cost: $0.750/M
- **magistral-small** (Mistral) — Intel: 16.8, Cost: $0.750/M
- **qwen3-30b-a3b-instruct-reasoning** (Alibaba) — Intel: 15.3, Cost: $0.750/M
- **deepseek-r1-distill-llama-70b** (DeepSeek) — Intel: 16, Cost: $0.787/M
- **mistral-medium-3-1** (Mistral) — Intel: 21.1, Cost: $0.800/M
- **devstral-medium** (Mistral) — Intel: 18.6, Cost: $0.800/M
- **mistral-medium-3** (Mistral) — Intel: 18.7, Cost: $0.800/M
- **deepseek-v3-1-terminus-reasoning** (DeepSeek) — Intel: 33.8, Cost: $0.800/M [SHORTLISTED]
- **deepseek-v3-1** (DeepSeek) — Intel: 28, Cost: $0.840/M
- **nova-2-0-lite-reasoning-medium** (Amazon) — Intel: 29.6, Cost: $0.850/M
- **nova-2-0-lite** (Amazon) — Intel: 17.9, Cost: $0.850/M
- **nova-2-0-omni-reasoning-low** (Amazon) — Intel: 23.2, Cost: $0.850/M
- **nova-2-0-lite-reasoning-low** (Amazon) — Intel: 24.2, Cost: $0.850/M
- **nova-2-0-omni-reasoning-medium** (Amazon) — Intel: 27.9, Cost: $0.850/M
- **nova-2-0-omni** (Amazon) — Intel: 16.6, Cost: $0.850/M
- **gemini-2-5-flash-reasoning** (Google) — Intel: 26.8, Cost: $0.850/M
- **gemini-2-5-flash-preview-09-2025** (Google) — Intel: 25.5, Cost: $0.850/M
- **gemini-2-5-flash-preview-09-2025-reasoning** (Google) — Intel: 31.1, Cost: $0.850/M
- **gemini-2-5-flash** (Google) — Intel: 20.5, Cost: $0.850/M
- **deepseek-v3-1-reasoning** (DeepSeek) — Intel: 27.6, Cost: $0.865/M
- **qwen3-next-80b-a3b-instruct** (Alibaba) — Intel: 20.1, Cost: $0.875/M
- **llama-3-1-nemotron-ultra-253b-v1-reasoning** (NVIDIA) — Intel: 15, Cost: $0.900/M
- **qwen3-coder-30b-a3b-instruct** (Alibaba) — Intel: 20, Cost: $0.900/M
- **minimax-m1-80k** (MiniMax) — Intel: 24.3, Cost: $0.963/M
- **glm-4-6-reasoning** (Z AI) — Intel: 32.5, Cost: $0.963/M
- **glm-4-7-non-reasoning** (Z AI) — Intel: 34.1, Cost: $1.000/M
- **sonar** (Perplexity) — Intel: 15.5, Cost: $1.000/M
- **glm-4-6** (Z AI) — Intel: 30.1, Cost: $1.000/M
- **glm-4.5** (Z AI) — Intel: 26.2, Cost: $1.000/M
- **kimi-k2** (Kimi) — Intel: 26.2, Cost: $1.075/M
- **qwen3-235b-a22b-instruct-2507** (Alibaba) — Intel: 24.7, Cost: $1.225/M
- **qwen3-vl-32b-instruct** (Alibaba) — Intel: 17.2, Cost: $1.225/M
- **qwen3-vl-235b-a22b-instruct** (Alibaba) — Intel: 20.6, Cost: $1.225/M
- **qwen3-235b-a22b-instruct** (Alibaba) — Intel: 16.9, Cost: $1.225/M
- **deepseek-v3-0324** (DeepSeek) — Intel: 21.8, Cost: $1.234/M
- **qwen3-14b-instruct-reasoning** (Alibaba) — Intel: 16.2, Cost: $1.313/M
- **kimi-k2-0905** (Kimi) — Intel: 30.8, Cost: $1.367/M
- **hermes-4-llama-3-1-405b** (Nous Research) — Intel: 17.6, Cost: $1.500/M
- **hermes-4-llama-3-1-405b-reasoning** (Nous Research) — Intel: 18.6, Cost: $1.500/M [SHORTLISTED]
- **claude-3-5-haiku** (Anthropic) — Intel: 18.7, Cost: $1.600/M
- **qwen3-next-80b-a3b-reasoning** (Alibaba) — Intel: 26.5, Cost: $1.875/M
- **o4-mini** (OpenAI) — Intel: 33, Cost: $1.925/M
- **o3-mini-high** (OpenAI) — Intel: 25.1, Cost: $1.925/M
- **o3-mini** (OpenAI) — Intel: 25.9, Cost: $1.925/M
- **claude-4-5-haiku** (Anthropic) — Intel: 31, Cost: $2.000/M
- **deepseek-r1-0120** (DeepSeek) — Intel: 18.8, Cost: $2.013/M
- **deepseek-r1** (DeepSeek) — Intel: 27, Cost: $2.063/M
- **qwen3-max-thinking** (Alibaba) — Intel: 39.7, Cost: $2.400/M [SHORTLISTED]
- **qwen3-max** (Alibaba) — Intel: 31.3, Cost: $2.400/M
- **qwen3-max-thinking-preview** (Alibaba) — Intel: 32.5, Cost: $2.400/M
- **qwen3-max-preview** (Alibaba) — Intel: 25.9, Cost: $2.400/M
- **qwen3-235b-a22b-instruct-2507-reasoning** (Alibaba) — Intel: 29.5, Cost: $2.625/M
- **qwen3-vl-235b-a22b-reasoning** (Alibaba) — Intel: 27.5, Cost: $2.625/M
- **qwen3-vl-32b-reasoning** (Alibaba) — Intel: 24.5, Cost: $2.625/M
- **qwen3-32b-instruct-reasoning** (Alibaba) — Intel: 16.5, Cost: $2.625/M
- **qwen3-235b-a22b-instruct-reasoning** (Alibaba) — Intel: 19.8, Cost: $2.625/M
- **magistral-medium-2509** (Mistral) — Intel: 27, Cost: $2.750/M [SHORTLISTED]
- **magistral-medium** (Mistral) — Intel: 18.7, Cost: $2.750/M
- **qwen-2-5-max** (Alibaba) — Intel: 16.3, Cost: $2.800/M
- **qwen3-coder-480b-a35b-instruct** (Alibaba) — Intel: 24.6, Cost: $3.000/M
- **mistral-large-2** (Mistral) — Intel: 15.1, Cost: $3.000/M
- **gemini-2-5-pro** (Google) — Intel: 34.5, Cost: $3.438/M
- **nova-2-0-pro-reasoning-medium** (Amazon) — Intel: 35.6, Cost: $3.438/M [SHORTLISTED]
- **nova-2-0-pro-reasoning-low** (Amazon) — Intel: 31.9, Cost: $3.438/M
- **nova-2-0-pro** (Amazon) — Intel: 22.9, Cost: $3.438/M
- **gpt-5-low** (OpenAI) — Intel: 39, Cost: $3.438/M
- **gpt-5-minimal** (OpenAI) — Intel: 23.7, Cost: $3.438/M
- **gpt-5-chatgpt** (OpenAI) — Intel: 21.8, Cost: $3.438/M
- **gpt-5-1-non-reasoning** (OpenAI) — Intel: 27.4, Cost: $3.438/M
- **gemini-2-5-pro-05-06** (Google) — Intel: 29.5, Cost: $3.438/M
- **o3** (OpenAI) — Intel: 38.3, Cost: $3.500/M
- **gpt-4-1** (OpenAI) — Intel: 25.6, Cost: $3.500/M
- **gpt-4o-2024-08-06** (OpenAI) — Intel: 18.8, Cost: $4.375/M
- **gpt-4o** (OpenAI) — Intel: 17.3, Cost: $4.375/M
- **gpt-5-2-non-reasoning** (OpenAI) — Intel: 33.5, Cost: $4.813/M
- **nova-premier** (Amazon) — Intel: 18.9, Cost: $5.000/M
- **claude-4-5-sonnet-thinking** (Anthropic) — Intel: 42.9, Cost: $6.000/M [SHORTLISTED]
- **claude-4-5-sonnet** (Anthropic) — Intel: 37.1, Cost: $6.000/M
- **grok-4** (xAI) — Intel: 41.4, Cost: $6.000/M [SHORTLISTED]
- **claude-35-sonnet** (Anthropic) — Intel: 15.9, Cost: $6.000/M
- **claude-4-sonnet** (Anthropic) — Intel: 33, Cost: $6.000/M
- **claude-3-7-sonnet-thinking** (Anthropic) — Intel: 34.6, Cost: $6.000/M
- **claude-3-7-sonnet** (Anthropic) — Intel: 30.8, Cost: $6.000/M
- **claude-4-sonnet-thinking** (Anthropic) — Intel: 38.6, Cost: $6.000/M [SHORTLISTED]
- **sonar-pro** (Perplexity) — Intel: 15.2, Cost: $6.000/M
- **grok-3** (xAI) — Intel: 25, Cost: $6.000/M
- **gpt-4o-2024-05-13** (OpenAI) — Intel: 16, Cost: $7.500/M
- **gpt-4o-chatgpt-03-25** (OpenAI) — Intel: 18.6, Cost: $7.500/M
- **claude-opus-4-5** (Anthropic) — Intel: 43, Cost: $10.000/M
- **o1** (OpenAI) — Intel: 30.7, Cost: $26.250/M
- **o1-preview** (OpenAI) — Intel: 23.7, Cost: $28.875/M
- **claude-4-1-opus** (Anthropic) — Intel: 23.6, Cost: $30.000/M
- **claude-4-opus-thinking** (Anthropic) — Intel: 27.4, Cost: $30.000/M
- **claude-4-1-opus-thinking** (Anthropic) — Intel: 31.9, Cost: $30.000/M
- **claude-4-opus** (Anthropic) — Intel: 22.2, Cost: $30.000/M
- **o3-pro** (OpenAI) — Intel: 40.7, Cost: $35.000/M
- **o1-pro** (OpenAI) — Intel: 25.8, Cost: $262.500/M
