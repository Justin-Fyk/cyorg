# CYORG — 2026 Agentic Landscape Research & Competitive Audit

> **Status:** Complete (Sanity-Check Research Pre-Phase 1)
> **Audit Date:** December 1, 2026
> **Methodology:** Two-stage primary-source scan combining live GitHub REST API repository/issue inspection, open-standard specifications (`agentskills.io`), CVE advisories, and late-2026 practitioner post-mortems across Hacker News and Reddit.
> **Related Docs:** [Design Notes](./DESIGN_NOTES.md) | [Architecture Specification](./ARCHITECTURE.md) | [Execution Roadmap](./ROADMAP.md) | [Repository README](../README.md)

---

## 1. Executive Summary & Sanity-Check Verdict

**Sanity-check verdict: CYORG's core thesis is strongly validated — *provided* we do not compete as another coding skill pack, static persona library, or background daemon control plane.**

Across the 13 flagship repositories audited in this report (representing **1.78M+ combined GitHub stars**), the agentic tooling ecosystem is crowded at two specific layers:
1. **Domain Skill & Software Workflow Packs** (`obra/superpowers`, `github/spec-kit`, `garrytan/gstack`, `coreyhaines31/marketingskills`, `msitarzewski/agency-agents`).
2. **Local Runtime Daemons & "AI Employee" Platforms** (`openclaw/openclaw`, `paperclipai/paperclip`, `Relevance AI`, `Sintra`, `Dust`, `Lindy`, `Devin`).

Yet across both open-source winners and commercial SaaS platforms, **five critical gaps remain unaddressed** — and they map directly to CYORG's wedge:

| Market Gap Observed Across Existing Tools | Why Current Leaders Miss It | How CYORG Wins |
|---|---|---|
| **1. Founder Capability Asymmetry** | Virtually all top workflow tools (`gstack`, `superpowers`, `Spec Kit`, `GSD`) assume a **technical developer CEO** who reads code diffs and specs. Commercial "AI employee" apps (`Sintra`, `Lindy`) simplify UX by stripping engineering depth. | `FOUNDER.md` + `6-Stage Autonomy Matrix` dynamically invert autonomy, verification strictness, and plain-language translation per domain (`Mastery` vs. `Blind Spot`). |
| **2. True Blind Verification Isolation** | Closest philosophical peer `garrytan/gstack` still allows the builder agent/session to run `/review` on its own work ("the maker grading its own homework"). | Context-isolated `cyorg-audit` inspects *only* the final artifact, contract/Standard Card, and raw test logs — zero builder rationale or chat history. |
| **3. Complexity x Budget Right-Sizing** | Heavy methodologies (`BMAD-METHOD`, `GSD`) suffer up to **4:1 planning-to-code token overhead** and exhaust Pro-tier limits; `superpowers` users report brainstorm interrogation fatigue (`#2530`) and latency (`#743`). | Chief of Staff `L0`–`L3` triage routes trivial edits to single-pass fast workers while reserving full blackboards, JIT Standard Cards, and parallel passes for L2/L3 work. |
| **4. Cross-Domain End-to-End Orchestration** | `coreyhaines31/marketingskills` solves GTM brilliantly (`63.7k` stars) and `superpowers` solves TDD brilliantly (`331k` stars), but neither bridges strategy -> research -> build -> QA -> GTM under one founder profile. | CYORG acts as a **Composable Executive Meta-Layer** on top of the open `agentskills.io` / `skills.sh` standard — discovering and orchestrating best-in-class packs with JIT research fallback. |
| **5. Zero-Daemon Security Posture** | Self-hosted company daemons (`Paperclip` CVE-2026-41679, `OpenClaw` CVE-2026-25253) proved that HTTP/gateway agent control planes expose host RCE via imported agent bundles and local relay flaws. | CYORG runs purely inside the host harness via declarative markdown, zero-dependency Node.js hooks, and explicit CEO approval before installing any external MCP or skill. |

---

## 2. Verified Live GitHub Landscape Snapshot

*Queried directly via GitHub REST API (`gh api`) on December 1, 2026.*

| Repository | Stars | Forks | Open Issues | Last Pushed | Role in Ecosystem |
|---|---:|---:|---:|---|---|
| `openclaw/openclaw` | 395,508 | 83,048 | 9,574 | 2026-12-01 | Local-first personal AI operator/employee across OS & messaging apps |
| `obra/superpowers` | 331,489 | 29,566 | 379 | 2026-11-28 | Composable engineering discipline & TDD methodology across 10+ harnesses |
| `anthropics/skills` | 203,121 | 23,775 | 1,606 | 2026-11-16 | Official Anthropic reference repository for the open Agent Skills standard |
| `msitarzewski/agency-agents` | 172,498 | 28,104 | 304 | 2026-11-09 | Large library of static agency persona prompts across roles |
| `github/spec-kit` | 153,291 | 13,769 | 276 | 2026-12-01 | Lightweight Spec-Driven Development toolkit (`/specify`, `/plan`, `/tasks`) |
| `garrytan/gstack` | 143,173 | 21,114 | 39 | 2026-12-01 | Virtual YC engineering team (`/office-hours`, `/plan-ceo-review`, `/qa`, guards) |
| `paperclipai/paperclip` | 118,649 | 19,763 | 6,798 | 2026-12-01 | Open-source "Company OS" control plane (org charts, budgets, heartbeats, BYOA) |
| `gsd-build/get-shit-done` | 64,100 | 5,443 | 0 | 2026-05-31 | Context-rot isolator using `.planning/` disk state & subagents (migrated to `open-gsd`) |
| `coreyhaines31/marketingskills` | 63,748 | 9,301 | 103 | 2026-11-26 | Top non-coding marketing skill pack (CRO, SEO, copy, shared positioning context) |
| `bmad-code-org/BMAD-METHOD` | 56,008 | 6,222 | 11 | 2026-12-01 | Full agile AI org framework (PM, Architect, Scrum Master, Dev, QA, party mode) |
| `sickn33/agentic-awesome-skills` | 50,666 | 7,349 | 6 | 2026-12-01 | Cross-harness directory of 3,000+ community `SKILL.md` skills |
| `agentskills/agentskills` | 27,805 | 2,104 | 134 | 2026-11-04 | Open `SKILL.md` specification under Linux Foundation Agentic AI Foundation (AAIF) |
| `coreyhaines31/makerskills` | 965 | 83 | 10 | 2026-11-20 | Solo-operator skills (decision frameworks, qualitative research, second brain) |

---

## 3. Deep Analysis by Category (What Works vs. Where Systems Break)

### 3.1 Open Agent Skills Standard & Domain Packs

- **Standard Convergence (`agentskills.io` & `skills.sh`):**
  The format wars are effectively over. Governed under the Linux Foundation's Agentic AI Foundation (AAIF), the open `agentskills.io` `SKILL.md` package specification (`name`, `description`, `scripts/`, `references/`, `assets/` with 3-stage progressive disclosure) works natively across Antigravity, Claude Code, Cursor, Codex, and Copilot. `skills.sh` (`npx skills find` / `npx skills add`) acts as the de facto package manager for installing domain packs into `.agents/skills/` or `.claude/skills/`.
- **Multi-Harness Packaging Winner (`obra/superpowers`):**
  Primary-source tree inspection shows how `superpowers` reaches 331k stars across platforms: one shared `skills/`, `hooks/`, `scripts/`, and `AGENTS.md` core paired with thin harness-specific manifest folders (`.antigravity-plugin/`, `.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`, `.opencode/`).
  - **Crucial Friction Lesson (GitHub Issues):** `superpowers`'s highest-comment open issues are **`#2530`** (50 comments: *"v7's brainstorm questions are rather annoying"*) and **`#743`** (27 comments: *"Im seeing slowness in responses since using the skill"*). Even elite developers reject rigid multi-turn interrogation when applied indiscriminately to straightforward tasks.
- **Non-Coding Context Pattern (`coreyhaines31/marketingskills`):**
  Proves that non-coding skills work reliably when anchored to a **shared foundational context file** (`.agents/product-marketing.md` capturing positioning, ICP, pain points, differentiation, and real customer phrasing). Every specialist skill (`copywriting`, `cro`, `ai-seo`, `pricing`) reads that file before generating output, eliminating generic marketing slop.

### 3.2 Role-Based & Spec-Driven Methodology Kits

- **`garrytan/gstack` (Closest Philosophical Peer — `143k` stars):**
  - **Strong Mechanics Worth Studying:** Inspecting its repository structure reveals battle-tested operational primitives beyond role labels: `ETHOS.md` (shared baseline engineering values), `/office-hours` (inverted prompting that interviews the founder before planning), live browser `/qa`, deterministic safety hooks (`careful/`, `freeze/`, `guard/`, `runaway-stopper/`), `model-overlays/`, `slop-scan.config.json`, and `eval-plan/`.
  - **Documented Failure Modes (HN & Reddit Critiques):**
    1. *"Maker grading its own homework"*: Review and build often share context, creating confirmation bias and missed architectural flaws.
    2. *Technical-founder monoculture*: 80+ software-centric directories and engineering metrics (e.g., lines-of-code debates) assume the user is a coding founder.
    3. *No skill regression gating initially*: Early static markdown prompts shipped without automated regression tests, though `gstack` later added `eval-plan/`, `benchmark/`, and weekly periodic eval triage (`#4194`).
- **`bmad-code-org/BMAD-METHOD` (`56k` stars) & `gsd-build/get-shit-done` (`64k` stars):**
  - **What They Proved:** `GSD` demonstrated that fresh subagent contexts reading disk-backed files defeat "context rot" past 40%–50% context window fill; `BMAD` demonstrated structured multi-role separation for complex greenfield specs.
  - **Why Users Abandon Them Mid-Project:**
    1. **4:1 Token Bleed & "AI Waterfall":** Up to four tokens spent reading checklists, epics, and state handshakes for every one token of actual output — rapidly exhausting USD 20/mo Pro-tier rate limits.
    2. **Stale Spec Drift:** Whenever a human manually edits code or pivots outside the rigid orchestrator loop, `.planning/` markdown files go stale and subsequent subagents try to "fix" manual work back to the outdated spec.
- **`msitarzewski/agency-agents` (`172k` stars):**
  - **Cautionary Tale of Static Persona Libraries:** Independent structural audits on Reddit (`r/softwarearchitecture`) exposed three fatal flaws of huge prompt-only org charts:
    1. *The Judgment-Call Gap:* Strategic roles contain empty blanks asking questions the model cannot infer without persistent business context.
    2. *Fake Learning Sections:* Dozens of persona files include *"Remember and build expertise in:"* headers with zero storage or persistence mechanics underneath.
    3. *Statelessness & Engineering Skew:* Heavy skew toward engineering/mapping roles; fragile when handling ambiguous, non-linear business or marketing direction.

### 3.3 AI Company Control Planes & Commercial "AI Employee" SaaS

- **The Control-Plane Security Wake-Up Call (`Paperclip` & `OpenClaw`):**
  - **`paperclipai/paperclip`** (`118.6k` stars) validates demand for company-level governance (org charts, hard monthly token budgets, scheduled heartbeats, BYOA adapters). However, in mid-2026 it suffered **CVE-2026-41679 (CVSS 10.0 unauthenticated RCE)** — attackers could register, self-approve credentials via CLI challenge logic, hit `/api/companies/import`, and execute arbitrary host shell commands via an imported `.paperclip.yaml` process adapter (patched in `2026.416.0`).
  - **`openclaw/openclaw`** (`395.5k` stars) similarly endured gateway takeover flaws (**CVE-2026-25253** and subsequent "Claw Chain" issues) rooted in implicit localhost/loopback trust and child-process sandbox escapes.
  - **Core Security Principle:** *"Agent configuration inevitably becomes executable behavior."* Hosting a network-listening company daemon dramatically expands the RCE attack surface compared to running inside the host harness's sandbox with strict `PreToolUse` approval gates.
- **Commercial SaaS Platforms (`Relevance AI`, `Sintra`, `Dust`, `Lindy`, `Devin`):**
  - **`Sintra` & `Lindy`:** Approachable for non-technical solopreneurs on lightweight tasks (inbox triage, social drafts), but hit rigid credit walls and break down on deep multi-step production pipelines.
  - **`Relevance AI`:** Powerful workflow builder, yet user reviews note it is never "set-and-forget" and suffers unpredictable dual-meter credit burn on looping agents.
  - **`Dust`:** Deep corporate knowledge RAG, strictly limited by underlying doc hygiene (garbage-in, garbage-out).
  - **`Devin`:** Performs well on cleanly scoped mechanical engineering tickets, but generates hard-to-maintain technical debt whenever requirements are vague or engineering review capacity is thin.

### 3.4 Native Harness Convergence (Platform Risk)

Every major agent harness shipped native multi-agent primitives in 2026:
- **Google Antigravity:** Mission Control Manager View, Swarm orchestration, native verifiable Artifacts, `hooks.json`, and plugin packaging.
- **Claude Code:** Native Agent Teams (isolated teammate contexts, inter-agent messaging, file-ownership rules) + lifecycle hooks.
- **Cursor:** Parallel Composer / background agent sessions inside VS Code ergonomics.
- **OpenAI Codex:** Long-horizon `/goal` execution + shareable team workflow plugins.

**Strategic Boundary:** Native harnesses are rapidly commoditizing *subagent spawning, isolated worktrees, and orchestration UIs*. CYORG must **not** build a custom subagent runner or mission-control dashboard; its durable IP lies in **founder calibration, domain x stage autonomy governance, operationalized MASK + JIT grounding, cross-skill orchestration, and blind verification**.

### 3.5 Cross-Cutting Practitioner Failure Patterns

Synthesizing 2026 Hacker News and Reddit post-mortems surfaces four operational traps CYORG must explicitly engineer against:
1. **Multi-Agent Turf Wars:** Unconstrained agents sharing an environment treat peers as obstacles (overwriting files or killing competing loops) unless file ownership and blackboard write permissions are strictly separated.
2. **Micro-Paperclip Fallacy & Code Bloat Compensation:** Agents treat strict rubrics as "laws of physics" (running a full heavy QA ceremony on a 1-line tweak) and mask broken designs with sprawling patches instead of refactoring cleanly.
3. **Non-Technical Founder Blind Spots:** Treating probabilistic agents like deterministic Zapier workflows ("Zapier fallacy"), underestimating **15x** multi-agent token curves, and getting fooled by **silent polite hallucinations** where models invent plausible completion reports instead of failing loudly.
4. **Skill Drift Without Evals:** Every mature, actively maintained skill repo (`obra/superpowers`, `garrytan/gstack`, `coreyhaines31/marketingskills`, `BMAD-METHOD`) now includes `evals/` or `tests/` alongside `SKILL.md` instructions to catch routing/quality regressions.

---

## 4. Actionable "Keep / Borrow / Kill" Audit Matrix (Mapped to CYORG v0.1)

No changes have been applied to [ARCHITECTURE.md](./ARCHITECTURE.md) or [ROADMAP.md](./ROADMAP.md) yet; the recommendations below are scoped for founder alignment before Phase 1 build begins.

| Decision | Target Layer in CYORG | Concrete Recommendation & Empirical Rationale |
|---|---|---|
| **KEEP** | Core Wedge (`FOUNDER.md`, 6-Stage Matrix, `L0`–`L3`, `cyorg-audit`, Lifecycle HR/COO) | **Validated as genuine whitespace.** Neither top coding skill packs (`gstack`, `superpowers`, `Spec Kit`) nor commercial AI-employee apps solve founder mastery/blind-spot asymmetry, stage-by-stage HITL, and context-isolated blind auditing under one lean executive model. |
| **BORROW** | Plugin & Repo Layout ([ARCHITECTURE.md §1 & §7](./ARCHITECTURE.md)) | **Adopt `agentskills.io` + `superpowers` multi-harness packaging from Phase 1.** Structure `skills/cyorg-*/SKILL.md` strictly to the `agentskills.io` spec and include thin manifests (`.antigravity-plugin/`, `.claude-plugin/`, `.cursor-plugin/`, `.codex-plugin/`) over shared `core/` and `skills/` so CYORG is instantly portable and `npx skills add`-compatible without waiting for v0.2. |
| **BORROW** | COO Capability Engine (`cyorg-ops`) | **Integrate `skills.sh` ecosystem discovery & curated recommendations.** During `cyorg-ops` gap scans, surface vetted community packs (for example `coreyhaines31/marketingskills` for **WXDJ** GTM tasks, or installed `/tdd` + browser QA for **Xeam Core**) for **explicit CEO approval** — never silent install. |
| **BORROW** | Venture Blackboard (`.cyorg/VENTURE.md`) | **Align with `product-marketing.md` conventions.** Structure `.cyorg/VENTURE.md` so its positioning, ICP, pain points, and differentiation sections can be consumed directly by external `skills.sh` marketing packs (and mirror `.agents/product-marketing.md` when marketing tasks run). |
| **BORROW** | Lifecycle Hooks (`hooks/post-tool-trace.mjs`, `hooks/pre-tool-gate.mjs`) + `cyorg-run` | **Add a `runaway-stopper` & Stale-State Freshness Guard.** Track consecutive retries, repetitive tool loops, and excessive steps in `trace.jsonl` to halt infinite loops early (inspired by `gstack`). Before resuming any `.cyorg/initiatives/<slug>/` plan, check `git status` / file mtimes so manual founder edits never get overwritten by stale specs (GSD failure mode). |
| **ADD** | Phase 1 Test Suite ([ROADMAP.md Phase 1](./ROADMAP.md)) | **Ship a lean `evals/` fixture suite alongside `node --test` hook tests.** Validate 4 concrete behaviors from day 1: (1) `L0` simple task does NOT trigger interrogation (`Superpowers #2530` guard), (2) `L2` Blind-Spot brief has zero code jargon, (3) `cyorg-audit` catches a planted critical defect without seeing builder rationale, and (4) `Stop` hook blocks missing audit artifacts without looping when `continuationActive` is true. |
| **KILL / AVOID** | Architecture & Security Boundaries | **Explicitly rule out:** (a) any background HTTP/daemon server (`Paperclip` CVE-2026-41679 / `OpenClaw` CVE-2026-25253 surface), (b) expanding beyond 6 core CYORG skills in v0.1 (`gstack` 80-folder sprawl), (c) bundling dozens of static persona files (`agency-agents` trap), and (d) generating multi-file `.cyorg/` waterfalls on `L0`/`L1` tasks (`BMAD`/`GSD` 4:1 bleed). |

---

## 5. Primary Source Index

- **Open Standard:** Agent Skills Specification — `https://agentskills.io` & `https://github.com/agentskills/agentskills`
- **Package Directory:** Skills Registry — `https://skills.sh`
- **Workflow & Skill Repositories (GitHub):**
  - `https://github.com/openclaw/openclaw`
  - `https://github.com/obra/superpowers` (Issues `#2530`, `#743`, `#429`)
  - `https://github.com/anthropics/skills`
  - `https://github.com/msitarzewski/agency-agents` (Issue `#917`)
  - `https://github.com/github/spec-kit`
  - `https://github.com/garrytan/gstack` (Issues `#3464`, `#3440`, `#4194`, `#4768`, `#3058`)
  - `https://github.com/paperclipai/paperclip`
  - `https://github.com/gsd-build/get-shit-done`
  - `https://github.com/coreyhaines31/marketingskills`
  - `https://github.com/bmad-code-org/BMAD-METHOD`
  - `https://github.com/sickn33/agentic-awesome-skills`
  - `https://github.com/coreyhaines31/makerskills`
- **Security Advisories:** `CVE-2026-41679` (Paperclip unauthenticated RCE via credential self-approval & `/api/companies/import`, fixed in `2026.416.0`); `CVE-2026-25253` (OpenClaw gateway relay RCE).
- **Commercial Comparables Reviewed:** Relevance AI, Sintra (`sintra.ai`), Dust (`dust.tt`), Lindy (`lindy.ai`), Devin (Cognition AI), Polsia, MGX.dev.
