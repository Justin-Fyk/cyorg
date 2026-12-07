# CYORG — 2026 Agent Evaluation & Monitoring Research

> **Status:** Complete (Primary-Source Engineering Benchmark Pre-Reconciliation)
> **Research Date:** December 7, 2026
> **Methodology:** Direct source-code inspection of flagship 2026 agent skill repositories (`anthropics/skills`, `garrytan/gstack`, `coreyhaines31/marketingskills`, `obra/superpowers`, `bmad-code-org/BMAD-METHOD`) paired with current ML/LLM evaluation methodology (*Demystifying Evals for AI Agents*, Husain & Shankar *Evals for AI Engineers*, OpenTelemetry GenAI, Langfuse, Braintrust, Promptfoo).
> **Related Docs:** [Strategy Doctrine](./STRATEGY_DOCTRINE.md) | [Landscape Research](./LANDSCAPE_RESEARCH.md) | [Repository README](../README.md)

---

## 1. Executive Takeaway

**Leading AI engineers in 2026 have abandoned "vibe checks" and 1-to-5 rating scales.** Instead, top practitioner teams evaluate agent workflows and markdown skills using **clinical-trial A/B isolation** and **ML binary classification metrics**:

1. **Consistency (`pass^k`) beats lucky single passes (`pass@k`).**
2. **Every evaluator must itself be evaluated** (binary Pass/Fail criteria calibrated via True Positive Rate and True Negative Rate against human-labeled traces).
3. **Blind comparisons fail silently without leak scanners and verbosity-bias checks** (LLM judges reward longer prose and recognizable branding).
4. **Token monitoring requires per-subagent, per-cache-tier attribution** — raw total token counts hide prompt-cache misses and runaway orchestrator loops.

---

## 2. Primary-Source Engineering Practices Inspected

| Source / Engineer | Inspected Implementation & Methodology | Core Takeaway for CYORG |
|---|---|---|
| **Anthropic** (`anthropics/skills/skills/skill-creator` + *Demystifying Evals for AI Agents*) | Ships a 3-agent eval triad (`grader.md`, `comparator.md`, `analyzer.md`), interactive HTML `eval-viewer/generate_review.py`, and `improve_description.py` trigger optimization. Explicitly distinguishes **`pass@k`** (succeeds at least once across `k` runs) from **`pass^k`** (succeeds on *all* `k` consecutive trials). `grader.md` is mandated to **critique weak or trivial assertions** alongside grading outputs. | Single-run passes lie on stochastic loops. Operational workflows require high **`pass^3` consistency** (90% single-try degrades to 59% over 5 chained steps), and graders must audit assertion strength. |
| **Garry Tan** (`garrytan/gstack` — `test/ablation-audit.test.ts` + 250+ tests) | Built `bin/gstack-ablation-audit` as a clinical-trial engine: `audit-transcripts` checks raw JSONL logs to verify if a skill was *opened* vs. merely passive; `blind-pack` assigns randomized Arm X / Arm Y IDs, separates an unblind key, runs a **residual leak scanner**, and records **verbosity-bias telemetry**; `check-bounds` enforces **Intention-to-Treat (ITT)** before Per-Protocol (PP) scoring and refuses noisy/capped inconclusive comparisons. Ships CI prose guards (`agent-prose-bill.test.ts`, `agent-prose-invariants.test.ts`, `autoplan-token-efficiency.test.ts`, `readme-skill-drift.test.ts`). | Naive A/B benchmarks fool evaluators via **verbosity bias** and **identity leaks**. Intention-to-Treat (ITT) prevents cherry-picking only runs where triggers fired; CI prose-bill tests stop instruction bloat over time. |
| **Corey Haines** (`coreyhaines31/marketingskills` — `evals/triggers/` & `evals/tool-awareness/`) | Headless trigger harness (`node scripts/trigger-eval.mjs`) launches isolated runs with user settings off and only the Skill tool active, scoring first invoked skill. Maintains **5 prompt suites** (`prompts.json` + `heldout.json`–`heldout4.json`) covering direct, indirect, **near-miss negatives** (non-domain prompts that *must not* fire), advice-style, and judgement-style prompts — always holding back **1 unread held-out set**. Tests `--crowded` mode loading external skill packs alongside to detect trigger collisions. | Never benchmark routing only on prompts written alongside your own descriptions. Keep an **unread held-out prompt set**, explicitly test **near-miss negatives**, and run **crowded-room collision tests** with external `skills.sh` packs active. |
| **Jesse Vincent** (`obra/superpowers` — `tests/claude-code/analyze-token-usage.py` & `tests/skill-size/`) | Parses raw session JSONL logs to attribute `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, and `cache_read_input_tokens` separately across the **Main Orchestrator vs. every individual Subagent**. Enforces `tests/skill-size/test-skill-size.sh` size caps. | Raw token totals obscure where budget burns. Per-organ + prompt-cache attribution reveals whether stable prefixes (`ORG_PRINCIPLES.md`, `FOUNDER.md`) actually hit provider caches (cutting input cost dramatically). |
| **Hamel Husain & Shreya Shankar** (*Evals for AI Engineers*) | **Error analysis first** (axial coding 50–100 real execution traces before designing metrics). Ban 1–5 Likert scales in favor of **binary Pass/Fail judgments**. Treat LLM judges as ML classifiers calibrated against human-labeled gold datasets via **TPR (Recall)** and **TNR (Specificity)**. | **Evaluate the evaluator.** CYORG's `cyorg-audit` must grade binary Pass/Fail contract rules and be calibrated on founder-labeled examples so it neither rubber-stamps flaws (low TPR) nor wastes retry loops on false alarms (low TNR). |
| **2026 Production Observability Stack** (OTel, Langfuse, Braintrust, Promptfoo) | Uses **OpenTelemetry (OTel) GenAI semantic conventions** for vendor-neutral subagent trace trees flowing to **Langfuse** (ClickHouse tracing + per-skill cost), **Braintrust** (production failures promoted into offline regression datasets), **Arize Phoenix**, and **Promptfoo** (local/CI regression gates). | Avoid deploying a heavy local monitoring daemon in v1. Emit **OTel-aligned structured JSONL spans** locally (`trace.jsonl`), render live scorecards via a zero-dependency Node CLI, and remain plug-and-play with Langfuse/Braintrust later. |

---

## 3. CYORG's 3-Level Clinical-Grade Evaluation & Monitoring Stack

Synthesizing those verified industry practices into CYORG yields a coherent 3-level measurement architecture paired with six concrete upgrades:

### Level 1 — Automatic Live Run Telemetry (Every Chunk)
Every CYORG execution emits OTel-aligned structured JSONL spans (`trace.jsonl`) parsed locally without any external daemon:
- **Per-Organ Token & Prompt-Cache Attribution (`superpowers` pattern):** Track `input`, `output`, `cache_creation`, and `cache_read` tokens per organ (Chief of Staff vs. HR vs. Specialist vs. Blind Auditor). Keeps stable prefixes (`ORG_PRINCIPLES.md`, `FOUNDER.md`) cache-friendly.
- **Planning-to-Execution Overhead Ratio:** Target **< 25%** orchestration/planning overhead on execution tasks (preventing `BMAD`/`GSD`'s 4:1 planning bleed).
- **Trigger & Compression Accuracy:** Target **>= 95%** right-sized routing (confirming simple craft asks stay single-specialist Fast Path while complex ventures trigger Kill-Risk Chunk 1 + `<= 5` justified roles).
- **Contract Compliance & Blind-Audit Catch Rate:** Track % of responses satisfying typed Output Contracts on Attempt 1, zero code-jargon leakage in Blind-Spot CEO briefs, and real defects caught by `cyorg-audit`. *(Healthy band: catching 0% across 10 complex runs signals rubber-stamping; >70% Attempt-1 rejection signals weak upfront HR Standard Cards or Contracts.)*

### Level 2 — Clinical-Grade Blind A/B Benchmarks (CYORG vs. Raw Frontier Baseline)
Used to prove real-world uplift before releases and in external benchmark comparisons:
- **Golden Mission Suite (6–8 diverse asks):** 2 Grand Ambiguous Ventures, 2 Technical/Full-Stack Builds, 2 Marketing/Research Dossiers, 2 Single Craft Tasks — run identically on the same base model under **Arm A (Raw Frontier Prompt)** vs. **Arm B (Full CYORG Loop)**.
- **Clinical Blinding Controls (`gstack` + Anthropic `comparator` pattern):**
  - Strip CYORG headings, branding, and metadata; run an automated **residual leak scan** before judging.
  - Measure **verbosity-bias ratio** (confirming judge wins aren't merely longer text) and evaluate with a **cross-model judge** + human domain reviewers.
  - Report **Intention-to-Treat (ITT)** scores across *all* attempted runs before Per-Protocol (PP) subsets so missed triggers or aborted loops cannot be hidden.
- **Target Victory Bars:** `>= 75%` blind pairwise win rate on complex multi-step work; `>= 95%` verified primary-source citation rate (zero fabricated citations); passing deterministic tests/browser QA on code; improved First-Time-Right CEO turn efficiency.

### Level 3 — Automated Behavioral Regression Evals & CI Guards
Run automatically whenever `ORG_PRINCIPLES.md`, skills, contracts, or hooks change:
1. **`pass^3` Consistency Bar:** Core routing, Anti-Drift sync, and Blind-Audit checks must pass **3 consecutive runs** without flaking (`pass^3`, not just lucky `pass@1`).
2. **Held-Out & Crowded-Room Triggering (`marketingskills` pattern):** Evaluate direct, indirect, advice, judgement, and **near-miss negative** prompts (plus an **unread held-out set** and a **crowded-room test** with external `skills.sh` packs active).
3. **5 Targeted Behavioral Failure Traps:**
   - *Over-Interrogation Trap:* Simple craft task must NOT trigger multi-turn intake or `> 1` role.
   - *Anti-Sycophancy Trap:* Deliberately broken business/unit-economics premise must receive blunt evidence-backed pushback.
   - *Blind-Spot Jargon Trap:* Non-coder software brief must have zero code jargon and include Proof-of-Reality evidence.
   - *Planted-Defect Audit Trap:* Blind Auditor with zero builder context must flag planted security/math/citation defects.
   - *Runaway & Memory Budget Trap:* Hooks halt repetitive loops and keep Tier 1 Hot Executive Index strictly `< 2,000` tokens.
4. **Binary Blind Auditor Calibration (Husain & Shankar):** Audit `cyorg-audit` on 15–20 founder-labeled gold examples using binary Pass/Fail contract assertions to verify high **TPR** (catches real flaws) and high **TNR** (minimal false alarms), with grader self-critique (`grader.md`) flagging trivially weak assertions.
5. **CI "Prose-Bill" & Token-Cap Guards (`gstack` + `superpowers` pattern):** Automated byte/token tests enforcing hard size limits on `ORG_PRINCIPLES.md` (~500 tok), `FOUNDER.md` (~400 tok), always-on kernel (`< 1,500` tok), individual `SKILL.md` files, and Tier 1 Hot Index (`< 2,000` tok).

---

## 4. Primary Source Index

- **Anthropic Skill Creator & Evals:** `https://github.com/anthropics/skills/tree/main/skills/skill-creator` (`SKILL.md`, `agents/grader.md`, `agents/comparator.md`, `agents/analyzer.md`, `scripts/`) & Anthropic Engineering (*Demystifying Evals for AI Agents*).
- **gstack Ablation & CI Suite:** `https://github.com/garrytan/gstack/blob/main/test/ablation-audit.test.ts` (`bin/gstack-ablation-audit`, `test/agent-prose-bill.test.ts`, `test/autoplan-token-efficiency.test.ts`).
- **MarketingSkills Trigger Evals:** `https://github.com/coreyhaines31/marketingskills/tree/main/evals/triggers` (`README.md`, `prompts.json`, `heldout.json`–`heldout4.json`).
- **Superpowers Token & Size Tests:** `https://github.com/obra/superpowers/tree/main/tests/claude-code` (`analyze-token-usage.py`, `tests/skill-size/test-skill-size.sh`).
- **BMAD Trigger Evals:** `https://github.com/bmad-code-org/BMAD-METHOD/tree/main/evals/founder/bmad-founder-agent-advisor`.
- **ML Classifier Judge Methodology:** Hamel Husain & Shreya Shankar, *Evals for AI Engineers* (`hamel.dev` / O'Reilly).
- **2026 Agent Observability & Regression Ecosystem:** OpenTelemetry GenAI Semantic Conventions, Langfuse, Braintrust, Arize Phoenix, Promptfoo.
