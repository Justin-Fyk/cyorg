# CYORG v1.0 — System Architecture Specification

> **Status:** Locked v1.0 Engineering Blueprint (Reconciled with Strategy Doctrine, Landscape Audit & Eval Research — Ready for Phase 1 Build)
> **Updated:** December 7, 2026
> **Runtime:** Zero-Dependency Node.js ESM (`.mjs`, Node 20+) over Multi-Harness `agentskills.io` Packaging
> **Related Docs:** [Strategy Doctrine](./STRATEGY_DOCTRINE.md) | [Skill Engineering Standard](./SKILL_ENGINEERING_STANDARD.md) | [Domain Glossary](./GLOSSARY.md) | [Landscape Research](./LANDSCAPE_RESEARCH.md) | [Eval & Monitoring Research](./EVAL_AND_MONITORING_RESEARCH.md) | [Execution Roadmap](./ROADMAP.md) | [Repository README](../README.md)

---

## 1. Multi-Harness Repository & Three-Layer State Topology

CYORG ships **one shared cognitive kernel** wrapped in thin multi-harness manifests (`agentskills.io` + `obra/superpowers` packaging pattern) and enforces clean three-layer state separation so one founder can run many ventures without context bloat or daemon security risk.

```text
1) Shared Plugin & Kernel Repository (Justin-Fyk/cyorg)
   ├── plugin.json                     # Antigravity root manifest
   ├── hooks.json                      # Antigravity lifecycle hook wiring
   ├── .antigravity-plugin/plugin.json # Multi-harness manifest (Antigravity)
   ├── .claude-plugin/plugin.json      # Multi-harness manifest (Claude Code)
   ├── .cursor-plugin/plugin.json      # Multi-harness manifest (Cursor)
   ├── .codex-plugin/plugin.json       # Multi-harness manifest (Codex)
   ├── rules/AGENTS.md                 # Always-on kernel (< 1,500 tokens / ~5 KB max)
   ├── core/
   │   ├── ORG_PRINCIPLES.md           # Layer 1 Constitution (~500 tokens, cache-friendly prefix)
   │   ├── contracts/                  # Layer 4 Typed Output Contracts (6 phase/handoff schemas)
   │   │   ├── brief.md
   │   │   ├── research.md
   │   │   ├── strategy.md
   │   │   ├── plan.md
   │   │   ├── audit.md
   │   │   └── executive-brief.md
   │   ├── templates/                  # MASK Charter, Domain Standard Card, ADR templates
   │   ├── schemas/                    # JSON schemas for config, chunk state & OTel traces
   │   └── lib/                        # Deep Modules (pure, dependency-injected Node 20+ ESM)
   │       ├── gates.mjs
   │       ├── memory.mjs
   │       └── telemetry.mjs
   ├── hooks/                          # Thin (~15-30 line) lifecycle hook Adapters
   │   ├── session-start.mjs
   │   ├── pre-tool-gate.mjs
   │   ├── post-tool-trace.mjs
   │   └── stop-verify.mjs
   ├── skills/                         # 5 Core agentskills.io Skills (progressive disclosure)
   │   ├── cyorg-init/SKILL.md
   │   ├── cyorg-run/SKILL.md
   │   ├── cyorg-hr/SKILL.md
   │   ├── cyorg-ops/SKILL.md
   │   └── cyorg-audit/SKILL.md
   ├── scripts/
   │   └── cyorg-metrics.mjs           # Zero-dep CLI rendering Level 1 OTel JSONL scorecards
   ├── tests/                          # Built-in Node test suite (node --test)
   └── evals/                          # Clinical-grade triggers, traps, TPR/TNR & A/B suite

2) Global Founder Layer (~/.cyorg/)
   ├── FOUNDER.md                      # 5-Signal Calibration (~400 tokens)
   ├── COFOUNDER.md                    # Complementary mandate & blind-spot translation rules
   ├── config.json                     # Gears, budget posture, permissions & model routing
   ├── ORG_PRINCIPLES.md               # Optional System 5 personal red lines
   ├── CAPABILITIES.md                 # COO registry of installed skills.sh packs, MCPs & CLIs
   └── standards-cache/                # TTL-stamped Domain Standard Cards

3) Venture Two-Tier Memory Layer (<project-root>/.cyorg/)
   ├── hot/                            # Tier 1: Hot Executive Index (< 2,000 tokens total)
   │   ├── VISION_AND_MARKET.md        # Drop-in compatible with marketingskills context
   │   ├── REALITY_AND_STATE.md        # Working state, constraints, top kill-risks & `## Vertical Horizon & Next Queue`
   │   └── DECISIONS_INDEX.md          # Active decisions + explicitly rejected options
   └── vault/                          # Tier 2: Cold Canonical Vault (unlimited, versioned)
       ├── decisions/ADR-XXX-*.md      # Timestamped ADRs (ACTIVE | SUPERSEDED, with superseded_by pointer)
       ├── research/YYYY-MM-*.md       # Grounded primary-source research dossiers
       └── chunks/NN-<slug>/           # Lean 2-3 artifact chunk trace (zero 8-file bloat)
           ├── state.json              # Phase, compression, coalition <= 5 & gate verdict
           ├── CONTRACT.md             # Combined Brief + Targeted Standard + Atomic Plan
           ├── AUDIT.md                # Clean-room Tri-Modal Blind Audit & binary checklist
           └── trace.jsonl             # OTel-aligned spans (actual deliverables live in repo)
```

### End-to-End Operating Flow

```mermaid
flowchart TD
    CEO["CEO Ask + FOUNDER.md (5 Signals -> 3 Gears)"] --> DRIFT["COO Anti-Drift Check (Sync REALITY_AND_STATE.md from Real State)"]
    DRIFT --> DESK["Unified Executive Desk (Co-Founder + Chief of Staff)"]
    DESK --> COMP{"Depth Compression Mode?"}
    COMP -->|"Single Craft Ask"| FAST["Fast Path: 1 Craft Specialist (Silent Delta Check -> Deliver)"]
    COMP -->|"Focused or Major Venture"| CHUNK["CoS Proposes Kill-Risk Chunk + Vertical Horizon & Coalition (<= 5 Roles)"]
    CHUNK --> HITL1{"CEO Approves Framing, Goals & Coalition?"}
    HITL1 -->|"Revise"| CHUNK
    HITL1 -->|"Approved"| GOV["Head of HR (MASK + JIT Standard Card) + COO (Skills/MCP Check)"]
    GOV -->|"Missing critical tool"| TOOL["COO Recommends Tool for Explicit CEO Approval"]
    GOV -->|"Equipped"| SPEC["Gate 1: Phase 5 Spec Goldfish (Zero-History CONTRACT.md Check)"]
    SPEC --> EXEC["C-Level -> Isolated Executors (Log Beyond-Scope Opportunities Upward; Never Talk to CEO)"]
    EXEC -->|"Deliverable + CONTRACT.md ONLY (No Builder Rationale)"| AUDIT["Gate 2: Phase 7 Delivery Goldfish (cyorg-audit Binary Contract Audit)"]
    AUDIT -->|"FAIL (Loop 1 <= 2 Tries)"| EXEC
    AUDIT -->|"Premise Break (Loop 2)"| ESC["Co-Founder Decision Brief to CEO"]
    ESC --> CHUNK
    AUDIT -->|"PASS"| PROOF["Stop Hook Verified -> Co-Founder Proof-of-Reality Pack"]
    FAST --> PROOF
    PROOF --> PROMOTE["Promotion Gate: Archive Chunk to Tier 2 Vault + 5-Line Delta to Tier 1 Hot Index"]
```

---

## 2. 4-Layer Constitutional Control Stack & Context Budget Invariants

1. **Zero-Dependency Node.js ESM Runtime:** All library modules, hook adapters, validators, and CLI metric scripts target **Node 20+** ESM (`.mjs`, verified locally on `v24.14.0`, zero Python dependencies) for identical execution across Windows, macOS, and Linux.
2. **Always-On Budget Invariant (`rules/AGENTS.md`):** Strictly **< 1,500 tokens (~5 KB max)**, functioning strictly as a router and security invariant block.
3. **4-Layer Behavioral Control Stack:**
   - **Layer 1 (`core/ORG_PRINCIPLES.md`, `~500` tok):** Stable cache-friendly prefix injected across all roles (zero sycophancy, fact/assumption ledger, primary-source grounding, no weakened checks, 2-strike premise escalation).
   - **Layer 2 (`~/.cyorg/FOUNDER.md`, `~400` tok):** Binds active Gear (`Mentor` / `Peer` / `Autonomous Executive`), jargon filters, and budget posture.
   - **Layer 3 (`skills/*/SKILL.md` + JIT Standard Cards):** Progressive disclosure strictly on-demand, embedding Contrastive Rubrics (*Amateur Slop vs. World-Class*).
   - **Layer 4 (`core/contracts/*.md`):** Typed Output Contracts (`brief`, `research`, `strategy`, `plan`, `audit`, `executive-brief`) validated mechanically by `gates.mjs` before phase transitions unlock.

---

## 3. Deep-Module Architecture (`core/lib/*.mjs`) & Thin Hook Adapters

Following `codebase-design` principles, all non-trivial logic lives inside **3 deep modules** with small external interfaces and injected filesystem/git adapters so 100% of business rules are unit-tested without spawning live LLMs.

| Deep Module | Interface Surface (Exports) | Hidden Implementation & Invariants |
|---|---|---|
| **`core/lib/gates.mjs`** | `evaluatePreTool(event, config, traceStats)`<br>`evaluateStopGate(event, chunkState, chunkDir, fsAdapter, config)`<br>`validateContract(markdown, contractType)`<br>`validateCoalition(coalition, config)` | Enforces permission classes (`fileDelete`, `gitPush`, `gitForcePush`, `toolOrMcpInstall`, `externalSpend`, `constitutionEdit`); blocks silent third-party MCP/CLI installs; runs `runaway-stopper` loop detection from `traceStats`; validates Typed Output Contracts; enforces `Stop` hook completion while strictly honoring `continuationActive === true` to prevent infinite agent loops. |
| **`core/lib/memory.mjs`** | `buildSessionDigest(globalDir, ventureDir)`<br>`checkAntiDrift(ventureDir, gitAdapter)`<br>`planPromotion(chunkDir, hotDir, vaultDir)` | Builds `< 400`-token `SessionStart` digests; enforces `< 2,000`-token budget on Tier 1 Hot Index; detects out-of-band git/timestamp changes before planning (`checkAntiDrift`); computes non-destructive Tier 1 delta compactions and `ACTIVE`/`SUPERSEDED_BY` Tier 2 ADR promotions (`planPromotion`). |
| **`core/lib/telemetry.mjs`** | `recordSpan(tracePath, span)`<br>`summarizeRun(tracePath)`<br>`checkProseBill(repoRoot)` | Appends OTel-aligned JSONL spans; aggregates per-organ `input`, `output`, `cache_creation`, and `cache_read` tokens; verifies `< 25%` planning-to-execution overhead ratio; checks automated byte/token ceilings across `AGENTS.md`, `ORG_PRINCIPLES.md`, `SKILL.md`, and Hot Index files. |

### Antigravity Lifecycle Hook Adapters (`hooks.json` -> `hooks/*.mjs`)

Each hook script is a **15–30 line Adapter** parsing Antigravity's camelCase protojson `stdin`, delegating to `core/lib/*.mjs`, and writing contract-compliant JSON to `stdout` (reusable verbatim for Claude Code adapters in v0.2):

| Hook Event | Adapter | Matcher | Action |
|---|---|---|---|
| `SessionStart` | `hooks/session-start.mjs` | N/A | Calls `buildSessionDigest`; injects `< 400`-tok Founder & Active Chunk Digest via `injectSteps` (or prompts `/cyorg-init`). |
| `PreToolUse` | `hooks/pre-tool-gate.mjs` | `run_command\|write_file\|edit_file\|call_mcp_tool` | Calls `evaluatePreTool`; enforces `force_ask`/`ask`/`deny` on destructive deletes, pushes, tool installs, external spend, or runaway loops. |
| `PostToolUse` | `hooks/post-tool-trace.mjs` | `*` | Calls `recordSpan`; writes compact OTel-aligned telemetry into active chunk `trace.jsonl`; returns `{}`. |
| `Stop` | `hooks/stop-verify.mjs` | N/A | Calls `evaluateStopGate`; exits `{}` if `continuationActive`, `!fullyIdle`, or user-canceled; otherwise blocks completion (`decision: "continue"`) if required `CONTRACT.md` or passing `AUDIT.md` is missing. |

---

## 4. The 5 Core `agentskills.io` Skills (v0.1 Scope)

Keeping v0.1 strictly capped at **5 cohesive skills** prevents tool sprawl (per v1 HITL Default, granular `/cyorg-settings` toggle menus are deferred to v2):

1. **`cyorg-init`:** Runs the 5-Signal calibration interview (or 10-second **Bio-Drop Shortcut**), drafts `~/.cyorg/FOUNDER.md`, `COFOUNDER.md`, and `config.json`, triggers initial `cyorg-ops` scan, and confirms defaults with the CEO.
2. **`cyorg-run`:** The Unified Executive Desk (Co-Founder + Chief of Staff). Triggers COO `checkAntiDrift`, maintains Vertical Horizon (`REALITY_AND_STATE.md` `## Vertical Horizon & Next Queue`), classifies Depth Compression (`single_craft` / `focused` / `major`), enforces the `<= 5` justified coalition cap with C-Level/CoS/Co-Founder-only CEO reporting (isolated Executors never address the CEO directly and route `Beyond-Scope Opportunities` upward), runs **2-Gate Elephant-Goldfish isolation** (Phase 5 Spec Goldfish + Phase 7 `cyorg-audit` without 5 repetitive user modal pauses), triggers Promotion Gate, and delivers plain-language **Proof-of-Reality Packs**.
3. **`cyorg-hr`:** Head of HR lifecycle skill. Compiles Cognitive Operating Procedures (`MASK_CHARTER.md` infused with Layer 1 `ORG_PRINCIPLES.md`, active Gear instructions, Cognitive Forcing Functions, and upward `Beyond-Scope Opportunities` channel) and targeted Delta Research into TTL-cached **Domain Standard Cards** with Contrastive Rubrics (*Amateur / AI-Slop vs. Top-1% Practitioner*).
4. **`cyorg-ops`:** COO lifecycle skill. Scans local skills, MCPs, and CLIs into `~/.cyorg/CAPABILITIES.md`, composes atomic `skills.sh` packs (`marketingskills`, `/tdd`, `/modern-web-guidance`, browser QA) while **blocking rival meta-orchestrators**, and surfaces vetted tool recommendations strictly for **explicit CEO approval**.
5. **`cyorg-audit`:** Strict zero-history Elephant-Goldfish verifier (Gate 1 Phase 5 Spec Goldfish on `CONTRACT.md`, Gate 2 Phase 7 Delivery Goldfish). Receives *only* `CONTRACT.md`, Domain Standard Card, workspace deliverable, and raw Type 1/2/3 execution logs (never builder chat/rationale; halts rather than faking an in-thread self-audit). Grades binary `PASS`/`FAIL`/`ESCALATE` contract rules, tracks Loop 1 retries (max 2), and emits `AUDIT.md`.

---

## 5. Canonical Data Contracts & Schemas

### 5.1 Global Founder Config (`~/.cyorg/config.json`)
```json
{
  "schemaVersion": "1.0.0",
  "founder": {
    "name": "Justin",
    "briefStyle": "concise-executive",
    "pushbackBluntness": "direct",
    "jargonInBlindSpots": "minimize-plain-language"
  },
  "budget": {
    "posture": "balanced",
    "modelRouting": { "fast": "inherit-flash", "workhorse": "inherit", "frontier": "inherit-pro" },
    "requireApprovalForExternalSpend": true
  },
  "domains": {
    "strategy": { "competence": "mastery", "defaultGear": "peer" },
    "marketing": { "competence": "mastery", "defaultGear": "peer" },
    "software": { "competence": "blind_spot", "defaultGear": "autonomous_exec" },
    "legal": { "competence": "blind_spot", "defaultGear": "mentor_with_human_flag" }
  },
  "permissions": {
    "fileDelete": "force_ask",
    "gitPush": "allow",
    "gitForcePush": "force_ask",
    "toolOrMcpInstall": "force_ask",
    "externalSpend": "force_ask",
    "constitutionEdit": "force_ask"
  }
}
```

### 5.2 Chunk State (`.cyorg/vault/chunks/NN-<slug>/state.json`)
```json
{
  "schemaVersion": "1.0.0",
  "chunkId": "01-kill-risk-viability",
  "compressionMode": "major",
  "activePhase": 3,
  "status": "IN_PROGRESS",
  "blindSpotExecution": false,
  "coalition": [
    { "role": "Hardware Economist", "gear": "peer", "orthogonalScope": "BOM & payback model" },
    { "role": "Permit Specialist", "gear": "peer", "orthogonalScope": "Grid & legal blockers" }
  ],
  "requiresAudit": true,
  "auditVerdict": "PENDING",
  "attemptCount": 1,
  "consecutiveErrorCount": 0
}
```
*Invariant:* `coalition.length <= 5`, and whenever `coalition.length > 1`, every entry requires a non-empty `orthogonalScope` justification.

### 5.3 OTel-Aligned Telemetry Span (`trace.jsonl`)
```json
{
  "ts": "2026-12-07T10:15:00Z",
  "chunkId": "01-kill-risk-viability",
  "organ": "specialist:permit",
  "phase": 3,
  "tool": "search_web",
  "status": "ok",
  "tokens": { "input": 1820, "output": 410, "cacheCreation": 0, "cacheRead": 1400 }
}
```

### 5.4 Tier 2 ADR Frontmatter (`vault/decisions/ADR-XXX-*.md`)
```markdown
---
id: ADR-012
status: ACTIVE
supersedes: ADR-009
superseded_by: null
verified_at: 2026-12-07
---
```

---

## 6. 3-Level Clinical-Grade Eval & CI Architecture (`tests/` + `evals/`)

1. **`tests/` (`node --test` — Deterministic CI Gate):**
   - `hooks-adapter.test.mjs`: Stdin/stdout contracts for all 4 hooks, `continuationActive` loop safety, `force_ask` install blocks, `runaway-stopper` trigger thresholds.
   - `gates.test.mjs`: Validates positive/negative parsing of all 6 Typed Output Contracts (`CONTRACT.md`, `AUDIT.md`, etc.), coalition orthogonality, and PreTool/Stop gates.
   - `memory.test.mjs`: Verifies `< 2,000`-token Hot Index cap, Anti-Drift git/mtime mismatch detection, and Promotion Gate `SUPERSEDED` ADR updates.
   - `telemetry.test.mjs`: Verifies OTel span recording, cache hit rates, planning overhead aggregation, and `checkProseBill` violations.
   - `prose-bill.test.mjs`: Automated byte/token ceilings on `rules/AGENTS.md` (`< 1,500` tok), `core/ORG_PRINCIPLES.md` (`<= 600` tok), all 5 `SKILL.md` files, JSON schema validation, and repo-wide relative link checks.
   - `evals-and-metrics.test.mjs`: Validates trigger/heldout/trap/calibration JSON fixtures, `cyorg-metrics.mjs` CLI, `leak-scan.mjs`, `score-calibration.mjs`, and `score-benchmark.mjs`.
2. **`evals/` (Behavioral & Clinical Benchmark Harness):**
   - `evals/triggers/`: Prompt sets (`direct`, `indirect`, `near-miss negatives`, unread `heldout.json`, and `--crowded` collision tests with `skills.sh` packs active).
   - `evals/traps/`: Automated fixtures testing `pass^3` reliability on Over-Interrogation (`Single Craft`), Anti-Sycophancy, Blind-Spot Jargon Leakage, and Planted-Defect Catching.
   - `evals/judge-calibration/`: 15–20 human-labeled traces verifying `cyorg-audit` binary **TPR** and **TNR** (with grader assertion self-critique).
   - `evals/benchmark/`: Headless runner (`Arm A: Raw Prompt` vs. `Arm B: CYORG`) with automated **residual leak scan**, **verbosity-bias telemetry**, and **Intention-to-Treat (ITT)** scoring before Per-Protocol analysis.
