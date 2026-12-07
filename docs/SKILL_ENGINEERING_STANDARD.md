# CYORG Skill, Kernel & Evaluation Engineering Standard

> **Status:** Canonical Engineering Standard (v1.0)
> **Scope:** Authoring and maintaining `rules/AGENTS.md`, `core/ORG_PRINCIPLES.md`, `skills/*/SKILL.md`, `core/templates/*.md`, `core/contracts/*.md`, and `evals/`.
> **Related Docs:** [Strategy Doctrine](./STRATEGY_DOCTRINE.md) | [Architecture Specification](./ARCHITECTURE.md) | [Eval & Monitoring Research](./EVAL_AND_MONITORING_RESEARCH.md)

---

## 1. Empirical Engineering Pillars

Every architectural rule in CYORG traces directly to reproducible agent engineering findings rather than prompt folklore:

| Pillar & Empirical Source | Observed Failure Mode | Mandatory CYORG Design Rule |
|---|---|---|
| **Cognitive Operating Procedures, Not Costumes** *(USC / EMNLP persona studies & Wharton "Playing Pretend")* | Static persona framing ("act as a brilliant principal X") yields zero or negative accuracy gains on reasoning and invites sycophancy. | Never rely on job-title roleplay. Encode **Cognitive Operating Procedures** in `MASK_CHARTER.md`: governing analytical frameworks, primary-source pre-flight steps, contrastive rubrics, and falsifiable `Reject if...` rules. |
| **Passive Kernel vs. Active Skill Recall** *(Vercel Next.js eval: passive `AGENTS.md` 100% vs. explicit `skills` 53%)* | On-demand skill triggers fail nearly half the time when universal reasoning protocols sit solely inside optional skills. | Keep the universal thinking protocol (**5-Step Pre-Flight**, **Proportional Scaling**, **Corporate Topology**, **Sharp Trigger Pointers**, **Escalation Bounds**) passively active in `rules/AGENTS.md`; keep heavy craft playbooks inside `skills/*/SKILL.md`. |
| **Rule Decay & Primacy Bias** *(ICLR ManyIFEval & Distyl IFScale)* | Instruction adherence collapses as rule count grows and directives get buried mid-context ("lost in the middle"). | 1) Front-load **5–7 high-leverage invariants** in `core/ORG_PRINCIPLES.md` and `rules/AGENTS.md`. 2) Offload deterministic rules, permission checks, loop breakers, contract parsing, and token math into `core/lib/*.mjs` + hooks. 3) Enforce **real subagent context splits** instead of role-switching inside one polluted thread. |
| **3-Tier Progressive Disclosure** *(`agentskills.io` spec)* | Monolithic skill prompts burn context cache, dilute attention, and collide with external `skills.sh` packs. | Split strictly into **Tier 1** (YAML `name` + imperative `description` <= 1024 chars with trigger + boundary exclusions), **Tier 2** (`SKILL.md` body targeting `< 1,200` tokens, hard CI cap `<= 2,500` tokens), and **Tier 3** (1-hop templates, contracts, and `standards-cache/` cards loaded only when active). |
| **Writing-for-Agents Discipline** *(Anthropic & `writing-for-agents`)* | Vague prohibitions ("don't be lazy"), buried caveats, and subjective adjectives produce untestable drift. | Use **positive framing** (state the required move alongside any hard boundary), **leading imperative verbs** at bullet starts, and **checkable completion criteria** (exact commands, schema invariants, or binary `PASS`/`FAIL`/`ESCALATE` outcomes). |
| **2-Gate Elephant-Goldfish Isolation** *(Google elephant-goldfish context model)* | Agents holding framing/coding history rationalize defects ("elephant bias"), while 5 repetitive user modal pauses break momentum without adding rigor. | Run **strict zero-history isolation** at exactly two gates (with **no** 5 repetitive modal pauses): **Gate 1 — Spec Goldfish (Phase 5)** checks `CONTRACT.md` for zero-context buildability and reuse; **Gate 2 — Delivery Goldfish (Phase 7 `cyorg-audit`)** grades deliverables, diff, and raw evidence against `CONTRACT.md` and `STANDARD_CARD.md` with **zero builder chat or rationale**. Halt and escalate if clean context isolation is unavailable. |
| **Anti-Flattery Enforcement** | Sycophantic praise masks broken unit economics, weak seams, and missing primary evidence. | Explicitly ban flattery across all organs and Co-Founder prose: never emit `"brilliant"`, `"great"`, `"smart"`, `"perfect"`, `"excellent"`, or `"spot-on"`, and never agree with an unverified premise without testing it. |

---

## 2. Progressive Disclosure & Context Budget Ceilings

Enforced mechanically by `checkProseBill()` in `core/lib/telemetry.mjs` and verified in CI (`tests/prose-bill.test.mjs`, estimating tokens as `Math.ceil(chars / 4)`):

| Layer / Artifact | Loading Tier | Target Budget | Hard CI Ceiling | Structural Requirement |
|---|---|---|---|---|
| `core/ORG_PRINCIPLES.md` | Layer 1 (Cache Prefix) | 380–520 tok | `<= 600` tok | 6–7 front-loaded positive invariants + anti-flattery & sovereignty guardrails |
| `rules/AGENTS.md` | Layer 1 (Always-On Kernel) | 800–1,100 tok | `< 1,500` tok | **No YAML frontmatter**; passive protocol, topology, sharp pointers, escalation matrix |
| `skills/*/SKILL.md` | Tier 2 (On-Demand) | `< 1,200` tok | `<= 2,500` tok | Tier-1 `description <= 1,024` chars; Tier-3 references strictly 1 hop deep |
| `.cyorg/hot/*.md` | Tier 1 Venture Memory | `< 1,500` tok | `<= 2,000` tok | Distilled state, `## Vertical Horizon & Next Queue`, and `ACTIVE` decision pointers only |

---

## 3. Horizontal vs. Vertical Responsibility & Executive Isolation

CYORG separates **vertical venture trajectory** from **horizontal chunk craft** to eliminate telephone-game collapse and scope drift:

1. **Vertical Trajectory (`Unified Executive Desk` = `Co-Founder + Chief of Staff`):**
   - Owns multi-chunk sequencing, Kill-Risk-First ordering, and `.cyorg/hot/REALITY_AND_STATE.md` (`## Vertical Horizon & Next Queue`).
   - Synthesizes verified chunk outcomes into `executive-brief.md` (`Proof-of-Reality Outcomes`, `Vertical Horizon & Next Queue`, `Beyond-Scope Opportunities & Capabilities`).
2. **Horizontal Craft Execution (`Domain C-Levels` -> `Isolated Executors`):**
   - Domain C-Levels decompose the active chunk into at most 5 orthogonal seats (`MASK_CHARTER.md`), pair each with a TTL-valid Domain Standard Card (`STANDARD_CARD.md`), and validate outputs before Phase 7 Goldfish audit.
   - **Strict CEO Isolation:** Only the Unified Executive Desk (Co-Founder + Chief of Staff) and summoned Domain C-Levels communicate with the CEO. **Isolated Executors never address the CEO directly.**
   - **Upward `Beyond-Scope Opportunities` Channel:** When an isolated Executor spots high-value leverage, architectural debt, or missing tooling outside its assigned `orthogonalScope`, it keeps its write scope untouched and logs the finding in `Beyond-Scope Opportunities` upward to its Domain C-Level -> Chief of Staff for Vertical Horizon triage.

---

## 4. Authoring & Review Checklist for New Skills or Templates

1. **Trigger Precision:** Verify Tier-1 `description` specifies positive triggers, excluded near-misses, and survives `--crowded` external pack tests (`>= 95%` trigger accuracy).
2. **Pre-Flight Alignment:** Confirm workflow invokes or preserves the 5-Step Pre-Flight Protocol (`Challenge Premise -> Primary-Source Grounding -> Select Method & Seam -> Hunt Edge Cases & Beyond-Scope Leverage -> Falsifiable Verification`).
3. **Deterministic First:** Route contract checks, permission enforcement, loop caps, and telemetry into `core/lib/*.mjs` rather than adding prose reminders.
4. **Hygiene & Formatting:** Zero unfinished placeholder markers, zero unescaped bare `$` outside code spans/fences, and strict adherence to `checkProseBill()` ceilings.
5. **Regression Traps:** Validate against `pass^3` traps (Over-Interrogation on `single_craft`, Anti-Sycophancy, Blind-Spot Jargon Leakage, and Planted-Defect Goldfish Catch).
