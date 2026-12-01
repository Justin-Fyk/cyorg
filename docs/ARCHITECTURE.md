# CYORG v0.1 — System Architecture Specification

> **Status:** Early Phase 0 Draft — Pending Reconciliation with [Strategy Doctrine](./STRATEGY_DOCTRINE.md) & [Landscape Research](./LANDSCAPE_RESEARCH.md)
> **Target Runtime:** Antigravity Plugin (v0.1) over a Harness-Agnostic Core (`core/`)
> **Script Runtime:** Zero-Dependency Node.js ESM (`.mjs`, Node 20+)
> **Related Docs:** [Design Notes](./DESIGN_NOTES.md) | [Execution Roadmap](./ROADMAP.md) | [Repository README](../README.md)

---

## 1. System Topology & Three-Layer State Separation

CYORG separates **reusable org mechanics**, **global founder identity**, and **per-venture execution state** so one founder can run many independent projects without cross-contamination or duplicate setup.

```text
1) Plugin & Kernel Repository (Justin-Fyk/cyorg)
   ├── plugin.json                     # Antigravity plugin manifest
   ├── hooks.json                      # Lifecycle enforcement wiring
   ├── rules/AGENTS.md                 # Always-on kernel (< 1,500 tokens / ~5 KB)
   ├── hooks/                          # Zero-dependency Node.js ESM hook handlers
   │   ├── session-start.mjs
   │   ├── pre-tool-gate.mjs
   │   ├── post-tool-trace.mjs
   │   └── stop-verify.mjs
   ├── skills/                         # Progressive-disclosure v0.1 skill suite
   │   ├── cyorg-init/SKILL.md
   │   ├── cyorg-settings/SKILL.md
   │   ├── cyorg-run/SKILL.md
   │   ├── cyorg-hr/SKILL.md
   │   ├── cyorg-ops/SKILL.md
   │   └── cyorg-audit/SKILL.md
   ├── core/                           # Harness-agnostic kernel (portable to v0.2+)
   │   ├── ORG_PRINCIPLES.md           # Baseline epistemic & quality culture
   │   ├── schemas/                    # JSON schemas & validation helpers
   │   └── templates/                  # MASK, Standard Card, Audit & Brief templates
   └── tests/                          # Node built-in test runner suite (node --test)

2) Global Founder State (~/.cyorg/)
   ├── FOUNDER.md                      # Narrative mastery, blind spots, comm style
   ├── COFOUNDER.md                    # Complementary executive mandate & pushback rules
   ├── config.json                     # 4 control knobs + Domain x 6-Stage Autonomy Matrix
   ├── ORG_PRINCIPLES.md               # Optional founder-specific cultural extensions
   ├── CAPABILITIES.md                 # COO registry of available skills, MCPs & CLIs
   └── standards-cache/                # TTL-stamped Domain Standard Cards (<domain>-<task>.md)

3) Venture / Project Blackboard (<project-root>/.cyorg/)
   ├── VENTURE.md                      # Project vision, invariants, domain & stack summary
   ├── decisions/                      # Immutable Architecture & Strategy Decision Records
   └── initiatives/<slug>/             # Isolated blackboard per task/initiative
       ├── state.json                  # Triage tier, active stage, required artifacts, status
       ├── 01-brief.md                 # Scoped problem, acceptance criteria, constraints
       ├── 02-standard-card.md         # Task-grounded JIT Domain Standard Card
       ├── 03-plan.md                  # Spec / work breakdown & specialist assignments
       ├── 04-deliverable-manifest.md  # Paths/outputs produced + automated check logs
       ├── 05-blind-audit.md           # Context-isolated System 3* audit & verdict
       ├── 06-ceo-brief.md             # Plain-language Co-Founder summary / Decision Brief
       └── trace.jsonl                 # Append-only tool & hook execution telemetry
```

### End-to-End Operating Loop

```mermaid
flowchart TD
    CEO["CEO Request (Natural Language)"] --> HookStart["SessionStart Hook injects Founder Digest"]
    HookStart --> CoS["Chief of Staff Triage (cyorg-run): Classify L0 to L3 + Check Autonomy Matrix"]
    CoS -->|"L0 Direct"| FastExec["Fast Worker executes directly"]
    CoS -->|"L1 to L3"| AutonomyGate{"Stage 1-2 Mode?"}
    AutonomyGate -->|"CO_CREATE / APPROVE"| Spar["Co-Founder aligns Strategy and Criteria with CEO"]
    AutonomyGate -->|"INFORM / AUTONOMOUS"| HRCheck
    Spar --> HRCheck["Head of HR (cyorg-hr): Check Standard Cache TTL or run JIT Research -> Compile MASK"]
    HRCheck --> OpsCheck["COO (cyorg-ops): Verify Skills / MCPs / CLIs"]
    OpsCheck -->|"Missing critical capability"| Recommend["Present vetted tool options for CEO approval"]
    OpsCheck -->|"Ready"| ExecMode{"Tier L1-L2 vs L3?"}
    ExecMode -->|"L1 or L2"| SingleSpec["Clean-room Specialist executes against 02-standard-card.md"]
    ExecMode -->|"L3 (After CEO Budget Approval)"| Compete["2-3 Isolated Specialists generate competing approaches"]
    Compete --> Synthesize["Blind Rubric Comparison + Top-2 Synthesis"]
    SingleSpec --> Checks["Run deterministic checks (tests / lint / browser) where applicable"]
    Synthesize --> Checks
    Checks --> AuditGate{"L2/L3 or Blind-Spot AUTONOMOUS?"}
    AuditGate -->|"Yes"| BlindAudit["Blind Auditor (cyorg-audit) inspects Deliverable + Contract ONLY"]
    AuditGate -->|"No (L1 Mastery)"| Report["Co-Founder Brief (06-ceo-brief.md)"]
    BlindAudit -->|"FAIL"| FixLoop["Targeted fix cycle (max 2 attempts, then escalate)"]
    FixLoop --> Checks
    BlindAudit -->|"ESCALATE_DEADLOCK"| Escalate["Decision Brief to CEO with options + recommendation"]
    BlindAudit -->|"PASS"| StopHook["Stop Hook verifies artifacts on disk"]
    FastExec --> StopHook
    StopHook --> Report
```

---

## 2. Runtime, Portability & Context Budget Constraints

1. **Zero-Dependency Node.js ESM Runtime:**
   - Every hook script and validator uses pure Node.js ESM (`.mjs`, targeting **Node 20+**; verified local runtime: `v24.14.0`, no Python runtime required).
   - Hooks must never rely on `bash`, `jq`, or Python so CYORG executes identically across Windows, macOS, and Linux.
2. **Always-On Context Budget Invariant (`rules/AGENTS.md`):**
   - Antigravity enforces a 24 KB per-file cap and a 20,000-token aggregate rules budget.
   - CYORG reserves **< 1,500 tokens (~5 KB max)** for `rules/AGENTS.md` — containing only:
     - Active Co-Founder executive posture & zero-sycophancy mandate.
     - Mandatory routing rule: inspect request complexity first; activate `cyorg-init` if `~/.cyorg/config.json` is absent, or `cyorg-run` for structured execution.
     - Hard security prohibitions (never auto-install tools/MCPs, never weaken/skip checks, never bypass `PreToolUse` gates).
   - Detailed checklists, schemas, and rubrics live strictly inside `skills/` and `core/` so they consume zero tokens until activated.
3. **Clean-Room Subagent Context Hygiene:**
   - Subagents never inherit chat banter or persuasive builder reasoning.
   - Builders receive: compiled MASK Role Charter + `01-brief.md` + `02-standard-card.md` + `03-plan.md` + scoped workspace files.
   - Auditors (`cyorg-audit`) receive: `01-brief.md` + `02-standard-card.md` + `04-deliverable-manifest.md` + target artifacts + raw automated check outputs. Builder rationale is explicitly excluded.

---

## 3. Chief of Staff 4-Tier Triage Engine (`L0`–`L3`)

Before dispatching work or calling research tools, `cyorg-run` assigns a complexity tier (`L0`–`L3`) and displays a single-line triage header in chat:
`[L2 Complex | Balanced | Domain: Software (Blind Spot) | Plan -> JIT Research -> Build -> Blind Audit]`

| Tier | Trigger & Blast Radius | Process Steps | Model Routing (`Lean` / `Balanced` / `Max Rigor`) | Verification & CEO Gate |
|---|---|---|---|---|
| **L0 — Direct** | Single localized edit, copy tweak, simple lookup; easily reversible. | 1 worker, zero blackboard ceremony. | `fast` / `fast` / `workhorse` | Self-check or visual/file diff; report directly. |
| **L1 — Standard** | Single feature, landing section, targeted competitor brief; low-medium risk. | Light brief (`01-brief.md`) -> Cache check -> Execute -> Deterministic check. | `fast`+`workhorse` / `workhorse` / `workhorse` | Deterministic check (build/lint/link check) or single-pass review. |
| **L2 — Complex** | Multi-file feature, GTM campaign plan, deep market research dossier; moderate risk. | Full blackboard -> Mandatory JIT Standard Card -> COO Capability Check -> Clean-room Specialist -> Deterministic checks -> **Mandatory Blind Audit**. | `workhorse` / `workhorse`+`frontier` on critical plan / `frontier` | Context-isolated `cyorg-audit` + `Stop` hook artifact lock. CEO interrupted only at `APPROVE` stages or deadlocks. |
| **L3 — Bet-the-Company** | Venture business model fork, core data architecture, regulated domain (fintech/legal), irreversible public/paid ship. | Full blackboard -> Deep Primary-Source Standard Card -> **2–3 isolated parallel approaches** -> Blind pairwise rubric + Top-2 synthesis -> Cross-model `cyorg-audit`. | **Requires explicit CEO confirmation regardless of Budget Mode** (`workhorse`+`frontier` / `frontier`) | Explicit CEO pre-flight approval before parallel spawn; Decision Brief sign-off + human domain expert warning on low-reliability domains (e.g., Legal). |

**2-Strike Escalation Cap:** If an implementation fails automated checks or `cyorg-audit` twice on the same premise, execution pauses immediately and escalates to the CEO/Co-Founder with root cause analysis rather than looping blindly.

---

## 4. Core v0.1 Skill Contracts

| Skill | Organizational Role | Trigger | Inputs | Outputs & Side Effects |
|---|---|---|---|---|
| **`cyorg-init`** | Onboarding Interviewer (Founder + HR + COO setup) | First run (`~/.cyorg/config.json` missing) or user invokes `/cyorg-init` | 6–8 structured interview questions (domains, mastery vs. blind spots, budget posture, permissions, comm style, venture values) | Writes `~/.cyorg/FOUNDER.md`, `COFOUNDER.md`, `config.json`, optional `ORG_PRINCIPLES.md`; triggers initial `cyorg-ops` scan; shows Autonomy Matrix summary for sign-off. |
| **`cyorg-settings`** | Executive Control Panel | User asks to view/change models, verbosity, permissions, or stage HITL rules | Current `~/.cyorg/config.json` + requested delta | Displays clean summary table; validates invariants (e.g., Blind-Spot `AUTONOMOUS` keeps mandatory audit); updates `config.json` and `FOUNDER.md` if roles shift. |
| **`cyorg-run`** | Chief of Staff + Co-Founder Interface | Non-trivial work requests or `/cyorg-run` | User prompt + `~/.cyorg/config.json` + `.cyorg/VENTURE.md` | Classifies `L0`–`L3`; resolves active Domain x 6-Stage Autonomy Matrix; scaffolds `.cyorg/initiatives/<slug>/`; orchestrates `cyorg-hr`, `cyorg-ops`, installed skills/subagents, and `cyorg-audit`; delivers `06-ceo-brief.md`. |
| **`cyorg-hr`** | Head of HR (MASK Role Compiler & JIT Grounder) | Invoked by `cyorg-run` on L1–L3 tasks or `/cyorg-hr` | Target discipline/task + `FOUNDER.md` + `ORG_PRINCIPLES.md` + `~/.cyorg/standards-cache/` | Checks cache freshness (TTL); if stale/missing, runs time-boxed primary-source research to author `02-standard-card.md` (and updates cache); compiles clean-room **Operationalized MASK Charter** for the assigned specialist. |
| **`cyorg-ops`** | COO (Capability Registry & Tool/MCP Gap Triage) | Setup (`cyorg-init`), new project init, or capability mismatch during `cyorg-run` | Installed skills (`~/.gemini/config/skills/`, workspace `.agents/skills/`), MCP servers (`mcp_config.json`), CLI tools (`git`, `gh`, `node`, etc.) | Writes/refreshes `~/.cyorg/CAPABILITIES.md`; maps tasks to deterministic code vs. installed tools vs. LLM; flags missing tools/MCPs with trust check & install command for **explicit CEO approval** (never auto-installs). |
| **`cyorg-audit`** | Blind Auditor (System 3*) | Mandatory on all L2/L3 tasks and `AUTONOMOUS` Blind-Spot stages | `01-brief.md` + `02-standard-card.md` + `04-deliverable-manifest.md` + target artifact + raw check logs (NO builder chat/rationale) | Launches context-isolated verification pass; checks spec compliance, epistemic rigor, hidden shortcuts, and failure modes; writes `05-blind-audit.md` with strict verdict (`PASS` / `FAIL` / `ESCALATE_DEADLOCK`). |

---

## 5. Deterministic Lifecycle Hooks (`hooks.json` & `hooks/*.mjs`)

CYORG relies on Antigravity's camelCase JSON stdin/stdout hook protocol rather than hoping agents remember markdown instructions across long turns.

| Hook Event | Script | Matcher | Behavior & Return Contract |
|---|---|---|---|
| **`SessionStart`** | `hooks/session-start.mjs` | N/A | Checks `~/.cyorg/config.json`. If missing, injects lightweight prompt directing the agent to offer `/cyorg-init`. If present, summarizes Founder profile, Budget Mode, and any active `.cyorg/initiatives/*/state.json` into a `<400 token` `injectSteps` `systemMessage`. |
| **`PreToolUse`** | `hooks/pre-tool-gate.mjs` | `run_command\|write_file\|edit_file\|call_mcp_tool` | Inspects tool arguments against `~/.cyorg/config.json` permissions: forces confirmation (`"decision": "force_ask"`) on `git push`, destructive file deletions (`rm -rf`, `Remove-Item -Recurse`), package/MCP global installs (`npm install -g`, `npx`, `agy plugin install`), or flagged external spend commands; protects `~/.cyorg/ORG_PRINCIPLES.md` / `config.json` from silent unapproved self-edits. |
| **`PostToolUse`** | `hooks/post-tool-trace.mjs` | `*` | If an active `.cyorg/initiatives/<slug>/state.json` exists, appends a compact telemetry record (`ts`, `tool`, `status`, `error`) to `trace.jsonl`. Never blocks; always returns `{}`. |
| **`Stop`** | `hooks/stop-verify.mjs` | N/A | Checks `terminationReason` and **`continuationActive`**. If `continuationActive === true`, `terminationReason !== "NO_TOOL_CALL"`, or `!fullyIdle`, exits cleanly (`{}`) to avoid infinite continuation loops or blocking user cancellation. Otherwise, checks active `state.json` for `L2`/`L3` or `AUTONOMOUS` Blind-Spot runs: if `02-standard-card.md` is missing or `05-blind-audit.md` lacks `Verdict: PASS` (and status is not `WAITING_CEO_APPROVAL` or `ESCALATED`), blocks stopping with `{"decision": "continue", "reason": "CYORG Gate: Complete required 02-standard-card.md and passing 05-blind-audit.md before finishing."}`. |

---

## 6. Core Data Schemas & File Contracts

### 6.1 Global Config (`~/.cyorg/config.json`)

```json
{
  "schemaVersion": "0.1.0",
  "founder": {
    "name": "Justin",
    "archetype": "digital-strategy-director-non-coder",
    "communication": {
      "verbosity": "executive-brief",
      "jargonInBlindSpots": "minimize-plain-language"
    }
  },
  "budget": {
    "mode": "balanced",
    "modelRouting": {
      "fast": "inherit-flash",
      "workhorse": "inherit",
      "frontier": "inherit-pro"
    },
    "requireApprovalForL3Tournament": true,
    "requireApprovalForPaidApis": true
  },
  "permissions": {
    "fileDelete": "ask",
    "gitPush": "force_ask",
    "toolOrMcpInstall": "force_ask",
    "externalSpend": "force_ask"
  },
  "domains": {
    "software": {
      "competence": "blind_spot",
      "stages": {
        "discovery": "CO_CREATE",
        "strategy": "APPROVE",
        "spec": "AUTONOMOUS",
        "execution": "AUTONOMOUS",
        "qa": "AUTONOMOUS",
        "ship": "APPROVE"
      }
    },
    "marketing": {
      "competence": "mastery",
      "stages": {
        "discovery": "CO_CREATE",
        "strategy": "CO_CREATE",
        "spec": "APPROVE",
        "execution": "INFORM",
        "qa": "APPROVE",
        "ship": "APPROVE"
      }
    },
    "research": {
      "competence": "mastery",
      "stages": {
        "discovery": "CO_CREATE",
        "strategy": "APPROVE",
        "spec": "AUTONOMOUS",
        "execution": "AUTONOMOUS",
        "qa": "APPROVE",
        "ship": "APPROVE"
      }
    }
  }
}
```

### 6.2 Initiative State (`.cyorg/initiatives/<slug>/state.json`)

```json
{
  "schemaVersion": "0.1.0",
  "initiativeId": "wxdj-q1-launch-gtm",
  "domain": "marketing",
  "tier": "L2",
  "currentStage": "execution",
  "status": "IN_PROGRESS",
  "founderCompetence": "mastery",
  "requiresStandardCard": true,
  "requiresBlindAudit": true,
  "attemptCount": 1,
  "createdAt": "2026-12-01T04:00:00Z",
  "updatedAt": "2026-12-01T04:12:00Z"
}
```

Valid `status` values: `IN_PROGRESS` | `WAITING_CEO_APPROVAL` | `AUDIT_FAILED` | `ESCALATED` | `COMPLETED`.
Valid `currentStage` values: `discovery` | `strategy` | `spec` | `execution` | `qa` | `ship`.

### 6.3 Operationalized MASK Role Charter (Compiled per Dispatch)

```markdown
# Role Charter: [Role Title — Framing Only]
- **Initiative:** <slug> | **Tier:** <L1/L2/L3> | **Stage:** <stage>
- **Founder Calibration:** <Mastery / Working / Blind Spot> — <output style rule>

## M — Mindset (Epistemic & Decision Heuristics)
- Ground decisions in primary sources, actual files, or observed tool outputs.
- Separate verified facts from assumptions; abstain/flag when evidence conflicts.
- Steelman alternatives and surface failure modes before executing.

## A — Attitude (Quality Bar & Failure Intolerance)
- Reject placeholders, fabricated citations, disabled tests, or weakened thresholds.
- Never self-certify completion on Blind-Spot deliverables; log objective checks honestly.
- Escalate after 2 failed attempts on the same premise rather than guessing.

## S — Skills (Bound Workflows & Contracts)
- Installed Skills / MCPs to invoke: [<skill-or-mcp-list>]
- Required Verification Commands: [<test/lint/browser commands or rubric>]
- Deliverable Output Path: `.cyorg/initiatives/<slug>/04-deliverable-manifest.md`

## K — Knowledge (Grounded Context)
- Read Only: `01-brief.md`, `02-standard-card.md`, `03-plan.md`, and listed workspace paths.
```

### 6.4 Domain Standard Card (`02-standard-card.md` & `~/.cyorg/standards-cache/`)

```markdown
---
domain: software-web-app
task_type: auth-and-dashboard-ui
verified_at: 2026-12-01
ttl_days: 30
sources:
  - https://example-primary-doc-or-standard
---
# Domain Standard Card: <Domain / Task Type>

## 1. World-Class Methodology (How Top Practitioners Approach This)
- Exact sequence of analytical/engineering steps before producing final artifacts.

## 2. Non-Negotiable Quality Bar
- Measurable acceptance thresholds (accessibility, security, financial math, citation depth, etc.).

## 3. Common Failure Modes & Anti-Patterns
- Specific traps AI agents or juniors fall into for this task type.

## 4. Capability & Tooling Triage
- Deterministic code/checks required vs. specialized MCP/3rd-party tools vs. human sign-off boundaries.

## 5. Handoff Contract to Next Stage / Blind Auditor
- Required files, evidence logs, and format expected by downstream verification.
```

### 6.5 Blind Audit Report (`05-blind-audit.md`)

```markdown
# Blind Audit Report: <initiative-slug>
- **Auditor Isolation:** Clean context (no builder rationale or chat history provided)
- **Contract Checked:** `01-brief.md`, `02-standard-card.md`, `04-deliverable-manifest.md`
- **Automated Checks Observed:** <exact command & pass/fail summary, or "N/A — subjective deliverable">

## Findings
| Severity | Dimension | Evidence / Line / Reference | Required Fix |
|---|---|---|---|
| Critical / Major / Minor | Spec / Quality Bar / Security / Epistemic | Exact observed flaw | Actionable delta |

## Verdict
Verdict: PASS | FAIL | ESCALATE_DEADLOCK
- **Plain-Language Rationale (1–3 sentences for Co-Founder/CEO):** ...
```

### 6.6 CEO Decision Brief (`06-ceo-brief.md`)

```markdown
# Executive Brief: <initiative-slug>
- **Status:** <Ready for Sign-Off | Completed | Needs Decision>
- **Triage & Cost Profile:** <L2 Complex | Balanced | Blind Audit: PASS>

## 1. Bottom Line (Plain Language)
- 2–4 sentences explaining what changed, what passed verification, and why it matters.

## 2. Options & Trade-Offs (Included When Decision Needed)
| Option | Upside | Risk / Cost | Reversible? |
|---|---|---|---|
| A (Recommended) | ... | ... | Yes / No |
| B | ... | ... | Yes / No |

## 3. Co-Founder Recommendation & Unresolved Risks
- Clear single recommendation + honest callout of any low-reliability / external expert flags.

## 4. Artifact Trail
- Brief: `01-brief.md` | Standard: `02-standard-card.md` | Audit: `05-blind-audit.md`
```

---

## 7. Multi-Harness Portability Map (v0.2 Readiness)

Keeping CYORG's kernel files in `core/` guarantees v0.1 stays specific to Antigravity only in thin adapter manifests:

| CYORG Layer | v0.1 Antigravity Plugin | v0.2 Claude Code Adapter | v0.2 KiloCode / OpenRouter |
|---|---|---|---|
| **Always-On Kernel** | `rules/AGENTS.md` | `CLAUDE.md` importing `core/ORG_PRINCIPLES.md` | Custom instructions / `.kilocoderules` |
| **On-Demand Workflows** | `skills/cyorg-*/SKILL.md` | `.claude/skills/cyorg-*/SKILL.md` | Mode prompts referencing `core/templates/` |
| **Lifecycle Enforcement** | `hooks.json` -> `hooks/*.mjs` | `.claude/settings.json` hooks -> `hooks/*.mjs` | CLI runner wrapper executing shared `core/` validators |
| **State & Blackboard** | `~/.cyorg/` + `.cyorg/` | Identical (`~/.cyorg/` + `.cyorg/`) | Identical (`~/.cyorg/` + `.cyorg/`) |
