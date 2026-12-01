# CYORG — Phased Execution Roadmap

> **Current Phase:** Strategy Phase Active — Early Phase 0 Draft On Hold Pending Reconciliation with [Strategy Doctrine](./STRATEGY_DOCTRINE.md)
> **Related Docs:** [Design Notes](./DESIGN_NOTES.md) | [Architecture Specification](./ARCHITECTURE.md) | [Repository README](../README.md)

---

## Phase 0: Discovery, Alignment & Canonical Spec (Complete)

- [x] Stress-tested initial conceptual brief against 2025–2026 empirical multi-agent research (scaling degradation, MAST failure taxonomy, persona myth, JudgeBiasBench, calibrated abstention, Mercor APEX).
- [x] Resolved all 9 founding design questions across two grilling rounds (harness scope, composable orchestration, executive UX, 3 budget modes, lifecycle HR/COO architecture, 6-stage autonomy matrix, baseline culture, and live validation missions).
- [x] Bootstrapped `Justin-Fyk/cyorg` repository and locked `DESIGN_NOTES.md`, `ARCHITECTURE.md`, `ROADMAP.md`, and `README.md`.

---

## Phase 1: v0.1 Universal Kernel & Antigravity Plugin (Next)

**Goal:** Build the minimal, hook-enforced CYORG operating system so any Antigravity workspace can onboard a founder and execute structured `L0`–`L3` tasks end-to-end.

### Deliverables
1. **Harness-Agnostic Kernel (`core/`):**
   - `core/ORG_PRINCIPLES.md` (default epistemic invariants, zero sycophancy, failure intolerance, blind-spot plain-language rule).
   - `core/schemas/`: JSON validators (`config.schema.json`, `state.schema.json`) and shared ESM validation helpers (`core/lib/validate.mjs`).
   - `core/templates/`: Operationalized MASK Role Charter, Domain Standard Card (`02-standard-card.md`), Blind Audit (`05-blind-audit.md`), and CEO Decision Brief (`06-ceo-brief.md`).
2. **Antigravity Plugin Surface:**
   - `plugin.json`, `hooks.json`, and `rules/AGENTS.md` (strictly **< 1,500 tokens / ~5 KB**).
   - Six progressive-disclosure skills: `cyorg-init`, `cyorg-settings`, `cyorg-run`, `cyorg-hr`, `cyorg-ops`, `cyorg-audit`.
3. **Zero-Dependency Node.js Lifecycle Hooks (`hooks/*.mjs`):**
   - `session-start.mjs` (profile & active initiative digest injection).
   - `pre-tool-gate.mjs` (permission & third-party install gate honoring `config.json`).
   - `post-tool-trace.mjs` (append-only JSONL telemetry).
   - `stop-verify.mjs` (`continuationActive`-safe blackboard & blind-audit completion gate).
4. **Automated Verification Harness (`tests/`):**
   - Unit and integration tests using `node --test` (Node 20+) validating hook stdin/stdout contracts, infinite-loop protection (`continuationActive`), permission gating, schema validation, and artifact completion rules.

### Exit Criteria
- All `node --test` suites pass cleanly on Windows with zero external runtime dependencies.
- `rules/AGENTS.md` stays strictly under 1,500 tokens (~5 KB).
- Running `/cyorg-init` generates valid `~/.cyorg/FOUNDER.md`, `COFOUNDER.md`, `config.json`, and `CAPABILITIES.md` in a live test workspace.

---

## Phase 2: Live Validation Shakedown (`WXDJ` & `Xeam Core`)

**Goal:** Prove CYORG beats a single raw frontier prompt on real-world rigor, blind-spot safety, and token efficiency across two opposite repositories.

### Benchmark Missions
1. **Mission A — WXDJ Marketing / GTM (`Mastery` Zone, Subjective Truth):**
   - Run an end-to-end marketing/strategy deliverable under `cyorg-run` (`L2`), using `CO_CREATE` strategy alignment, JIT Domain Standard Card, and context-isolated `cyorg-audit`.
2. **Mission B — Xeam Core Software Build (`Blind Spot` Zone, Objective Truth):**
   - Run an end-to-end product feature or build task using `CO_CREATE` discovery -> `APPROVE` strategy -> `AUTONOMOUS` spec/execution/QA + mandatory `cyorg-audit` + automated tests/checks -> plain-language `06-ceo-brief.md`.

### Validation Scorecard (CYORG v0.1 vs. Raw Baseline)

| Metric | Measurement Method | Target Signal |
|---|---|---|
| **Deliverable Rigor** | Blind pairwise rubric check against Domain Standard Card | Noticeably higher primary-source grounding and fewer skipped steps |
| **Blind-Audit Catch Rate** | Real defects caught in `05-blind-audit.md` before CEO sees output | Catches >0 genuine critical/major flaws missed by builder |
| **CEO Cognitive Load** | Count of founder interruptions + plain-language clarity in `06-ceo-brief.md` | Zero code jargon in Blind-Spot summaries; interrupts only at `CO_CREATE`/`APPROVE` gates |
| **Token & Tier Discipline** | `trace.jsonl` model-tier distribution and L0–L3 routing adherence | Routine sub-tasks stay on `fast`/`workhorse`; zero runaway loops |

### Exit Criteria
- Both `WXDJ` and `Xeam Core` missions complete cleanly end-to-end; all discovered workflow friction, hook edge cases, or prompt gaps are patched in v0.1.1.

---

## Phase 3: v0.2 Portability & Multi-Archetype Validation

**Goal:** Generalize CYORG beyond Antigravity and beyond a single founder profile.

1. **Multi-Harness Adapters:** Ship thin wrappers over shared `core/` for **Claude Code** (`.claude-plugin/plugin.json` + `.claude/settings.json` hooks) and **KiloCode / OpenRouter** CLI flows.
2. **Synthetic Second Archetype Shakedown:** Test a contrasting founder profile (e.g., Senior Software Engineer weak on Marketing/GTM) to confirm the Autonomy Matrix flips cleanly without touching kernel code.
3. **Human-Curated Retrospective Loop (`/cyorg-retro`):** Structured post-mortem skill that reads `.cyorg/` traces and CEO corrections to propose explicit, human-approved diffs to `~/.cyorg/standards-cache/` and `ORG_PRINCIPLES.md`.

---

## Phase 4: v0.3+ Selective Extensions (Gated by Phase 2–3 Telemetry)

Only build after Phase 2 and Phase 3 confirm real leverage and clean cost baselines:

1. **Automated Cross-Model Blind Judging:** Route `cyorg-audit` cleanly across distinct model families (e.g., Gemini builder <-> Claude/OpenRouter auditor) to neutralize self-preference judge bias.
2. **Bounded L3 Tournament Runner:** Native orchestration of 2–3 parallel isolated solution branches with blind rubric scoring and Top-2 synthesis.
3. **Optional Control-Plane UI / Paperclip Bridge:** Expose `.cyorg/` blackboard state and `trace.jsonl` telemetry into a lightweight visual dashboard or `paperclipai/paperclip` adapter.
