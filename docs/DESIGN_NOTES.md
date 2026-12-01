# CYORG — Design Notes & Founding Decisions

> **Status:** Early Phase 0 Record — Evolved & Superseded by [Strategy Doctrine](./STRATEGY_DOCTRINE.md)
> **Scope:** Cybernetic Organization (`CYORG`) v0.1 Founding Thesis, Empirical Constraints, Decision Register, and Operationalized Role Doctrine
> **Related Docs:** [Architecture Specification](./ARCHITECTURE.md) | [Execution Roadmap](./ROADMAP.md) | [Repository README](../README.md)

---

## 1. Core Thesis & Market Gap

Frontier AI models are capable across research, strategy, product design, software engineering, and marketing. Yet real-world multi-agent workflows consistently produce sloppy or brittle outcomes because they take shortcuts around the epistemic rigor, verification discipline, and role accountability that elite organizations rely on.

At the same time, existing tools leave a clear architectural gap:

| Existing Ecosystem | What It Solves Well | Where It Falls Short for CYORG |
|---|---|---|
| **Engineering Skill Packs** (`mattpocock/skills`, `addyosmani/agent-skills`, `poteto` / `pstack`) | High-rigor software engineering loops (`/grill-me`, `/tdd`, `/spec`, `/code-review`). | Assume a senior engineer user, focus narrowly on software engineering, lack cross-domain chaining (strategy -> research -> build -> GTM), and default to expensive frontier-only token budgets. |
| **Multi-Agent Frameworks** (`CrewAI`, `MetaGPT`, `LangGraph`) | Developer primitives for role graphs, state machines, and SOP pipelines. | Code-first developer SDKs; heavy inter-agent chat creates context drift, step repetition, and token explosions. |
| **Company Control Planes** (`paperclipai/paperclip`, `ChiefOfStaff`, `OpenExecutive`) | Org-chart metaphors, token budgets, heartbeats, and BYOA runtime adapters. | Treat role competence as a prompt label or leave methodology, verification rigor, and founder calibration up to external scripts. |

**CYORG's wedge** combines four missing primitives into a portable executive operating layer on top of existing agent runtimes:

1. **Founder-Calibrated Asymmetry (`FOUNDER.md`):** Explicitly models the human founder's strengths (`Mastery`), working areas, and `Blind Spots` to dynamically tune autonomy, plain-language executive translation, and verification strictness per domain.
2. **Complexity x Budget Right-Sizing (`L0`–`L3`):** Routes tasks by complexity, blast radius, and reversibility across cheap/fast, workhorse, and frontier models — avoiding 15x multi-agent overhead on simple changes.
3. **Just-in-Time Domain Competence:** Replaces brittle, stale job-title prompts with a mandatory pre-execution research pass producing cached, primary-source **Domain Standard Cards** (*"what does up-to-date world-class work in this domain require?"*).
4. **Deterministic Operationalization of "World-Class":** Translates subjective excellence ("act like a top professional") into concrete epistemic heuristics, failure-intolerance rules, artifact schemas, and lifecycle hooks that verify work even when the founder cannot inspect raw technical output directly.

---

## 2. Empirical Evidence & Design Constraints

CYORG's design rejects naive corporate role-play and unconstrained agent swarms based on verified empirical findings (2024–2026):

| Research / Source | Core Finding | Concrete Design Constraint in CYORG |
|---|---|---|
| **Google Research & MIT (`arXiv:2512.08296`)** — *Towards a Science of Scaling Agent Systems* | Sequential multi-agent planning **degrades performance by 39%–70%**; single capable agents outgrow coordination gains past a ~45% capability baseline. Centralized orchestration contains error amplification (**4.4x vs. 17.2x** in uncoordinated swarms), while parallel fan-out boosts decomposable tasks up to **+80.8%**. | **No deep sequential management chains.** Keep control flat and artifact-driven. Reserve multi-agent fan-out strictly for parallel research or bounded L3 option exploration. |
| **UC Berkeley MAST (`arXiv:2503.13657`)** — *Why Do Multi-Agent LLM Systems Fail?* | Open-source multi-agent frameworks exhibit **41%–86.7% failure rates**, driven by spec/design issues (~44%), inter-agent misalignment (~32%), and missing/flawed verification (~24%). | Eliminate conversational handoffs ("telephone game") in favor of structured `.cyorg/` blackboard files and deterministic `Stop`-hook verification gates. |
| **Anthropic** — *Building Effective Agents* & *Multi-Agent Research System* | Single autonomous agents consume **~4x** standard chat tokens; multi-agent orchestrators consume **~15x** due to re-synthesis and schema bloat. | Enforce Chief of Staff **L0–L3 triage** upfront so trivial/standard tasks stay single-agent on fast or workhorse tiers. |
| **Wharton Generative AI Labs (`arXiv:2512.05858`)** — *Playing Pretend* | Assigning prestige expert personas ("world-class physicist/CMO") yields **zero factual accuracy gain** and can degrade objective reasoning by shifting compute into stylistic role-play. | Strip decorative persona fluff. Executive titles exist only as clean UI framing for the CEO; actual competence comes from operationalized **MASK**, live retrieval, and blind verification. |
| **Calibrated Abstention (2026)** | Frontier models abstain **64%–80%** when evidence is absent, but drop to **9.5%–21.7%** under conflicting evidence ("conflict blindness"). | Self-reported confidence cannot certify blind-spot deliverables. Enforce objective checks plus a context-isolated **Blind Auditor** (`cyorg-audit`) before completion. |
| **JudgeBiasBench (`arXiv:2603.08091`) & Self-Evolving Agent Literature** | Frontier LLM judges exceed **50% error rates** on bias tests (length, position, self-preference). Unguided self-evolving prompt loops trigger **judge collapse and reward hacking** on subjective tasks (**Sovereign Fitness Paradox**). | Defer automated Darwinian prompt self-evolution out of v0.1. Permanent skill/standard updates require external evidence and explicit human approval. |
| **Mercor APEX (2026) & Stanford RegLab (2024)** | Practitioner-graded agent competence varies sharply across domains (Accounting **71.5%**, Software **54.6%**, Physical Engineering **50.7%**, Legal **27.4%**; specialized legal RAG hallucinations **17%–33%**). | Make **Capability-Boundary Triage** mandatory: route deterministic math/checks to code, specialist tasks to vetted MCPs/tools, and high-liability/low-reliability calls to human experts. |

---

## 3. Scope Hygiene: Kept vs. Deferred from Initial Brainstorming

The original conceptual brainstorm ([initial brief](c:/Users/Admin/Downloads/gemini-code-1795985306673.md)) surfaced strong systems thinking alongside premature complexity. To keep v0.1 shippable, testable, and aligned with lean token budgets, scope was split as follows:

| Concept | Decision | Rationale |
|---|---|---|
| **Founder Invariants (System 5)** | **Kept** | Non-negotiable identity, budget ceilings, and permissions locked in `~/.cyorg/`. |
| **Artifact-First Blackboard** | **Kept** | Prevents inter-agent drift and preserves an auditable trail in `.cyorg/initiatives/<slug>/`. |
| **Context-Isolated Blind Audit (System 3*)** | **Kept** | Critical guardrail for Founder Blind Spots; auditor inspects raw deliverable + contract only, never builder rationale. |
| **Capability-Boundary Triage** | **Kept** | Essential to avoid forcing LLMs to do deterministic code or high-liability human work. |
| **Management-by-Exception & Decision Briefs** | **Kept** | Protects CEO attention on reversible work while escalating strategic forks cleanly. |
| **Bounded Parallel Exploration (L3)** | **Kept (Capped)** | Capped at 2–3 competing options with Top-2 synthesis and explicit CEO budget confirmation (replaces 5–10x swarms). |
| **Automated Darwinian Prompt Evolution** (`SkillOpt` / `DarwinX` / `GEPA`) | **Deferred (v0.3+)** | High risk of Sovereign Fitness Paradox / reward hacking on subjective strategy/marketing tasks before telemetry baselines exist. |
| **Academic VSM & Pressure-Field Abstractions** | **Deferred / Simplified** | Replaced with clear functional roles (CEO, Co-Founder, Chief of Staff, HR Compiler, COO Ops, Blind Auditor). |
| **Standalone Control-Plane Web UI** | **Deferred (v0.2+)** | Ship first as a harness-native plugin inside Antigravity (`core/` stays portable for later Claude Code / Paperclip / UI adapters). |

---

## 4. Founding Decisions Register (Locked Q1–Q9)

| ID | Decision Area | Locked Choice | Rationale & Key Constraint |
|---|---|---|---|
| **Q1** | **v0.1 Form Factor & Harness** | Harness-agnostic `core/` shipped and tested first as a native **Antigravity Plugin**; Claude Code / KiloCode / OpenRouter adapters follow in v0.2. | Exploits native `hooks.json`, subagents, and progressive skills immediately without dual-maintaining runners during design iteration. |
| **Q2** | **Ecosystem Composition** | **Composable Orchestrator** with Just-in-Time (JIT) research fallback. | Detects and routes to installed best-in-class skills/MCPs (e.g., `/tdd`, `/modern-web-guidance`, `/canvas`, `/code-review`); falls back cleanly to JIT research for users with zero companion packs. |
| **Q3** | **Founder Interaction UX** | **Clean Executive Interface** + inspectable `.cyorg/` artifacts. | One cohesive Co-Founder / Chief of Staff voice in chat (`[L2 Complex \| Balanced \| Research -> Build -> Blind Audit]`, plain-language Decision Briefs). Avoids multi-persona chat theater; specialist dossiers live on disk. |
| **Q4** | **Budget & Model-Tier Controls** | 3 Budget Modes (`Lean` / `Balanced` / `Max Rigor`) + hard pre-flight confirmation gate before L3 multi-option runs or paid external API spend. | Supports both flat-rate subscriptions (Antigravity) and pay-per-token APIs (OpenRouter) while preventing runaway multi-agent burn. |
| **Q5 & Q9** | **v0.1 Live Validation Missions** | Anchor v0.1 acceptance on two contrasting existing GitHub repos: **WXDJ** (Marketing/GTM — Founder Mastery, subjective truth) and **Xeam Core** (Software build — Founder Blind Spot, objective truth). | Proves cross-domain universality and blind-spot safety on real projects against a raw single-prompt baseline (quality, defect catch rate, CEO interruptions, token cost). |
| **Q6** | **HR & COO Organizational Functions** | **Lifecycle functions (skills + hooks)**, NOT always-on runtime chat agents. | Preserves the organizational benefits of HR (culture/role compilation) and COO (tooling/workflows) without triggering sequential multi-agent degradation. Hard security rule: COO recommends vetted missing tools/MCPs, **never** auto-installs third-party code silently. |
| **Q7** | **Stage-by-Stage HITL & Settings** | **6-Stage Autonomy Matrix** (`Discovery`, `Strategy`, `Spec/Slicing`, `Execution`, `QA/Verification`, `Ship/Spend`) x 4 modes (`CO_CREATE`, `APPROVE`, `INFORM`, `AUTONOMOUS`), paired with `/cyorg-init` and `/cyorg-settings`. | Gives founders granular stage control per domain (e.g., Justin co-creates strategy/ideation on software while running specs/code/evals autonomously behind blind audit). |
| **Q8** | **Baseline Org Culture** | Opinionated, deterministic `ORG_PRINCIPLES.md` baked into every compiled role, extensible per founder/venture. | Enforces zero sycophancy, primary-source grounding, no weakened tests/checks, calibrated abstention, and plain-language executive summaries by default. |

---

## 5. Operationalized Role Architecture

### 5.1 Separating Live Execution from Lifecycle Governance

CYORG avoids the "corporate relay" trap by splitting responsibilities across **when** they execute:

- **Founder (CEO) & Co-Founder Interface (Runtime Executive Pair):** Sets System 5 vision/constraints, spars as a peer in `Mastery` domains, and takes autonomous technical ownership with plain-language exception reporting in `Blind Spot` domains.
- **Chief of Staff (`cyorg-run` — Runtime Router):** Classifies every task (`L0`–`L3`), resolves the active Domain x 6-Stage Autonomy Matrix, manages the `.cyorg/` blackboard, dispatches specialists/skills, and packages Decision Briefs.
- **Head of HR (`cyorg-hr` — Compile-Time Role & Standard Builder):** Runs during role instantiation and domain grounding (not as conversational chatter). Compiles `ORG_PRINCIPLES.md` + `FOUNDER.md` + **Operationalized MASK** + cached/fresh **Domain Standard Card** into clean, isolated execution briefs.
- **COO (`cyorg-ops` — Setup & Capability-Gap Governance):** Builds `~/.cyorg/CAPABILITIES.md`, wires deterministic lifecycle enforcement via `hooks.json`, and detects missing MCP servers/skills/CLIs — surfacing vetted installation recommendations for explicit CEO approval.
- **Blind Auditor (`cyorg-audit` — Context-Isolated System 3*):** Clean-room verification subagent invoked on L2/L3 tasks and all `AUTONOMOUS` Blind-Spot stages. Sees *only* the final artifact, objective test/lint logs, and contract/Standard Card — never builder explanations.

### 5.2 The Operationalized MASK Model

To eliminate empty persona adjectives while preserving real-world HR rigor, **MASK** maps directly to four deterministic specification blocks inside every Role Charter:

| MASK Dimension | Anti-Pattern (Forbidden) | CYORG Operational Definition (Required) |
|---|---|---|
| **M — Mindset** | *"Think like an award-winning visionary strategist."* | **Epistemic & Decision Heuristics:** Explicit rules on hypothesis testing, falsification, steelmanning trade-offs, separating verified facts from inference, and abstaining when sources conflict. |
| **A — Attitude** | *"Be passionate, bold, and relentless."* | **Quality Bar & Failure Intolerance:** Explicit refusal conditions (zero placeholder outputs, zero `@ts-ignore` / `.skip` workarounds, zero fabricated citations, hard escalation when blocked). |
| **S — Skills** | *"Use world-class best practices."* | **Bound Workflows & Tooling:** Exact installed skills/MCPs discovered by `cyorg-ops`, deterministic verification commands, and strict input/output blackboard schemas. |
| **K — Knowledge** | *"Draw on 20 years of industry experience."* | **Grounded Context & JIT Standards:** `FOUNDER.md` calibration, venture invariants, `.cyorg/` blackboard files, and a TTL-stamped **Domain Standard Card** sourced live from primary authorities. |

---

## 6. Stage-by-Stage Autonomy Calibration (Reference Profiles)

The 6-Stage Autonomy Matrix adapts cleanly to wildly different founder archetypes without changing CYORG's kernel.

### Example A: Non-Coding Strategy Director (Justin's Baseline)

| Domain | 1. Discovery / Ideation | 2. Strategy / Direction | 3. Spec / Slicing | 4. Execution / Build | 5. QA / Verification | 6. Ship / Spend |
|---|---|---|---|---|---|---|
| **Software** *(Blind Spot)* | `CO_CREATE` | `APPROVE` | `AUTONOMOUS` | `AUTONOMOUS` | `AUTONOMOUS` *(+ Mandatory Blind Audit)* | `APPROVE` |
| **Marketing / GTM** *(Mastery)* | `CO_CREATE` | `CO_CREATE` | `APPROVE` | `INFORM` | `APPROVE` | `APPROVE` |
| **Research / Strategy** *(Mastery)* | `CO_CREATE` | `APPROVE` | `AUTONOMOUS` | `AUTONOMOUS` | `APPROVE` | `APPROVE` |

### Example B: Senior Software Engineer Founder (Weak on GTM)

| Domain | 1. Discovery / Ideation | 2. Strategy / Direction | 3. Spec / Slicing | 4. Execution / Build | 5. QA / Verification | 6. Ship / Spend |
|---|---|---|---|---|---|---|
| **Software** *(Mastery)* | `CO_CREATE` | `APPROVE` | `APPROVE` | `INFORM` | `INFORM` | `APPROVE` |
| **Marketing / GTM** *(Blind Spot)* | `CO_CREATE` | `APPROVE` | `AUTONOMOUS` | `AUTONOMOUS` | `AUTONOMOUS` *(+ Mandatory Blind Audit)* | `APPROVE` |

**Invariant:** Whenever Stage 4 (`Execution`) or Stage 5 (`QA/Verification`) is set to `AUTONOMOUS` inside a Founder `Blind Spot` domain, CYORG automatically locks in **deterministic checks (where applicable) + context-isolated `cyorg-audit` verification** as a hard `Stop`-hook prerequisite before presenting completion to the CEO.
