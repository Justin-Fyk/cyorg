# CYORG v1.0 — Phased Execution Roadmap

> **Status:** Locked v1.0 Execution Blueprint (Reconciled — Ready for Phase 1 Kernel Build)
> **Updated:** December 7, 2026
> **Related Docs:** [Strategy Doctrine](./STRATEGY_DOCTRINE.md) | [Domain Glossary](./GLOSSARY.md) | [Architecture Specification](./ARCHITECTURE.md) | [Landscape Research](./LANDSCAPE_RESEARCH.md) | [Eval & Monitoring Research](./EVAL_AND_MONITORING_RESEARCH.md) | [Repository README](../README.md)

---

## Phase 0: Strategy, Primary Research & Reconciled Blueprint (Complete)

- [x] **Strategy Doctrine Locked:** Structured Cognitive Capital, "Brain before Body", 3 Interaction Gears, Universal 7-Phase Spine & Depth Compression, Cognitive Forcing Functions, Tri-Modal Verification, Decoupled Accountability Tree (`<= 5` justified roles), Two-Tier Memory, 5-Signal Calibration, 4-Layer Control Stack, and 3-Level Eval Stack ([Strategy Doctrine](./STRATEGY_DOCTRINE.md)).
- [x] **Primary-Source Competitive & Eval Audits:** Audited 13 flagship repositories (`1.78M+` combined stars), CVE advisories, and 2026 clinical-grade eval harnesses ([Landscape Research](./LANDSCAPE_RESEARCH.md), [Eval & Monitoring Research](./EVAL_AND_MONITORING_RESEARCH.md)).
- [x] **Shareable Visual System Reference:** Shipped interactive 10-slide pitch deck & system explorer ([Pitch Deck](./cyorg-deck.html)).
- [x] **Canonical Vocabulary & v1.0 Engineering Blueprint:** Locked [Domain Glossary](./GLOSSARY.md) and reconciled [Architecture Specification](./ARCHITECTURE.md).

---

## Phase 1: v0.1 Universal Kernel, Deep Modules & Harness Adapters (Next)

**Goal:** Build the minimal, zero-dependency CYORG Brain packaged under `agentskills.io` over clean deep modules (`core/lib/*.mjs`), lifecycle hooks, 5 core skills, and deterministic CI/eval gates.

### Atomic Build Slices
1. **Slice 1A — Control Stack & Multi-Harness Packaging:**
   - Author `core/ORG_PRINCIPLES.md` (`~500` tok), all 6 Typed Output Contracts (`core/contracts/*.md`), MASK/Standard Card/ADR templates (`core/templates/`), JSON schemas (`core/schemas/`), and `rules/AGENTS.md` (`< 1,500` tok).
   - Wire thin manifests (`plugin.json`, `hooks.json`, `.antigravity-plugin/`, `.claude-plugin/`, `.cursor-plugin/`, `.codex-plugin/`).
2. **Slice 1B — Deep Modules & Thin Hook Adapters:**
   - Implement `core/lib/gates.mjs`, `core/lib/memory.mjs`, and `core/lib/telemetry.mjs` with injectable adapters.
   - Implement the 4 thin lifecycle adapters (`hooks/session-start.mjs`, `hooks/pre-tool-gate.mjs`, `hooks/post-tool-trace.mjs`, `hooks/stop-verify.mjs`).
   - Ship `tests/` (`hooks.test.mjs`, `contracts.test.mjs`, `memory-budget.test.mjs`, `prose-bill.test.mjs`) under `node --test`.
3. **Slice 1C — 5 Core `agentskills.io` Skills:**
   - Author `cyorg-init`, `cyorg-run`, `cyorg-hr`, `cyorg-ops`, and `cyorg-audit` strictly adhering to progressive disclosure and Contrastive Rubrics.
4. **Slice 1D — Clinical Eval & Scorecard CLI Scaffold:**
   - Build zero-dependency `scripts/cyorg-metrics.mjs` (renders OTel JSONL spans, per-organ token + prompt-cache hit rates, and planning-overhead ratio).
   - Populate initial `evals/triggers/` (incl. near-miss negatives and unread held-out prompts), `evals/traps/`, and `evals/benchmark/` blind leak-scan CLI.

### Phase 1 Exit Criteria
- `node --test` passes 100% on Windows Node 20+ with zero third-party npm dependencies.
- `prose-bill.test.mjs` confirms `rules/AGENTS.md < 1,500` tokens, `core/ORG_PRINCIPLES.md <= 600` tokens, and Tier 1 Hot Index `< 2,000` tokens.
- Running `/cyorg-init` generates valid `~/.cyorg/FOUNDER.md`, `COFOUNDER.md`, `config.json`, and `CAPABILITIES.md` in an isolated test workspace.

---

## Phase 2: Live Validation & Clinical A/B Shakedown (`WXDJ` & `Xeam Core`)

**Goal:** Prove CYORG beats raw frontier prompting on rigor, blind-spot safety, and token discipline across contrasting real repositories and craft tasks.

### Validation Missions
1. **Mission A — `WXDJ` Marketing / GTM (Gear 2 Peer Mastery, Subjective Truth):** Run an end-to-end positioning/campaign chunk using `VISION_AND_MARKET.md` + `marketingskills` atomic composition + Type 2/3 Blind Audit.
2. **Mission B — `Xeam Core` Software Build (Gear 3 Autonomous Blind Spot, Objective Truth):** Run an end-to-end feature build with Pre-Chunk Anti-Drift sync -> visual prototype alignment -> autonomous Goldfish slicing & build -> Type 1 tests/browser QA -> plain-language **Proof-of-Reality Pack**.
3. **Mission C — Single Craft Compression Check:** Verify focused single-deliverable creative asks execute silently via Fast Path with zero interrogation or boardroom ceremony (`pass^3`).

### Clinical A/B Scorecard (CYORG vs. Raw Frontier Baseline)

| Metric | Evaluation Protocol | Target Bar |
|---|---|---|
| **Blind Pairwise Win Rate** | Arm X / Y blinded packets, residual leak scan, verbosity-bias check & Intention-to-Treat (ITT) scoring before Per-Protocol | `>= 75%` win rate on complex multi-step missions |
| **Empirical Grounding** | Type 2 source verification across research deliverables | `>= 95%` verified primary citations, zero fabricated sources |
| **Workflow Consistency** | Repeated runs on routing, Anti-Drift sync & planted-defect traps | `pass^3` across all core regression traps |
| **Token Overhead Discipline** | `cyorg-metrics.mjs` per-organ & cache attribution from `trace.jsonl` | `< 25%` planning-to-execution overhead ratio |
| **Judge Calibration** | Audit `cyorg-audit` binary verdicts against 15–20 founder-labeled gold traces | Verified high **TPR** (defects caught) & high **TNR** (low false alarms) |

---

## Phase 3: v0.2 Cross-Harness Polish & Optional Controls

1. **Multi-Harness Validation:** Exercise the shared kernel live inside Claude Code, Cursor, and Codex alongside Antigravity (`evals/triggers/ --crowded` collision tests).
2. **Synthetic Multi-Archetype Shakedown:** Validate contrasting `FOUNDER.md` profiles (Solo Senior Engineer weak on GTM; First-Time Visionary needing Gear 1 Mentor guidance).
3. **Optional v2 Extensions:** Add `/cyorg-settings` granular per-stage autonomy overrides for power users and human-gated `/cyorg-retro` retrospective diffs (updating cached standards only on founder approval).

---

## Phase 4: Horizon 3 — "The Body" (Accessible Executive Workspace)

Only after Phase 2–3 confirm durable quality-per-token gains:
- Wrap the proven, repo-decoupled CYORG Brain in an accessible web/desktop executive workspace designed for non-technical visionaries, scientists, and strategists — featuring visual chunk roadmaps, interactive Proof-of-Reality viewers, live OTel/Langfuse cost dashboards, and curated `skills.sh` specialist discovery.
