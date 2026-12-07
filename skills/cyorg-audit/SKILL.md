---
name: cyorg-audit
description: "Clean-room Goldfish verifier for CYORG modeled on elephant-goldfish context isolation and Tri-Modal Verification. Use when running Phase 5 Spec Goldfish pre-execution review on CONTRACT.md (Comprehension Check + Zoom-Out) or Phase 7 Delivery Goldfish blind audit of artifacts, diffs, and raw Type 1/2/3 evidence emitting AUDIT.md. Must execute inside a fresh zero-history subagent with zero executor chat; halt if isolation is unavailable. Do not use for strategy routing (cyorg-run), standard cards (cyorg-hr), tool discovery (cyorg-ops), or in-thread self-audit."
---

# CYORG Clean-Room Goldfish Verifier (`cyorg-audit`)

Run binary, context-isolated verification for Phase 5 (`Spec Goldfish`) and Phase 7 (`Delivery Goldfish`) under [ORG_PRINCIPLES.md](../../core/ORG_PRINCIPLES.md) and [audit.md](../../core/contracts/audit.md).

## Hard Non-Negotiable Invariants

1. **Strict Context Isolation (`Elephant-Goldfish`):** Execute ONLY inside a fresh zero-history subagent receiving strictly: (a) target `CONTRACT.md` (or Phase 5 draft), (b) [STANDARD_CARD.md](../../core/templates/STANDARD_CARD.md), (c) actual artifact/diff, and (d) raw Type 1/2 logs, screenshots, or primary sources—ZERO executor chat or rationale. If isolation is unavailable or builder chat is present, **HALT immediately**, report `"Goldfish review blocked: context isolation unavailable"`, and refuse in-thread self-audit.
2. **Hard Anti-Flattery & Honesty Ban:** Emit zero praise filler (`"brilliant"`, `"great"`, `"smart"`, `"perfect"`, `"excellent"`, `"spot-on"`) and zero apologies. Cite only observed files, lines, sources, and post-edit command outputs; fail `.skip`/`.todo`, suppressed checks, or weakened assertions.

## Step 1: Verify Clean-Room Isolation
Confirm execution inside a fresh zero-history subagent holding only `CONTRACT.md`, Standard Card, artifact/diff, and raw evidence; drop any builder rationale. If isolation is missing, halt with `"Goldfish review blocked: context isolation unavailable"`.

*Done when:* Fresh isolated execution is verified with zero builder chat (or audit halts with the block string).

## Step 2: Lock Mode & Truth Class
Route pre-execution `CONTRACT.md` / [plan.md](../../core/contracts/plan.md) checks to **Spec Goldfish (Phase 5)**, and post-execution checks to **Delivery Goldfish (Phase 7)**. Bind `CONTRACT.md` Truth Class (`Type 1 | Type 2 | Type 3`).

*Done when:* Gate mode (`Spec` vs. `Delivery`) and Truth Class(es) are locked.

## Step 3: Execute Mode A (`Spec Goldfish`) OR Mode B (`Delivery Goldfish`)
- **Mode A — Spec Goldfish (Phase 5):** Run (a) *Comprehension Check* (restate goal, non-goals, `orthogonalScope`, and binary checks cold from `CONTRACT.md` to expose unstated assumptions) and (b) *Zoom-Out / Inventive Catalyst* (check live repo seams to catch false compromises, missed reuse, or missing failure tests).
- **Mode B — Delivery Goldfish (Phase 7 Tri-Modal Audit):**
  - *Type 1 (Executable Proof):* Verify diff fits `orthogonalScope`; inspect post-edit test, build, lint, security, and browser QA outputs; confirm edge-case checks pass intact.
  - *Type 2 (Empirical Source Audit):* Audit load-bearing claims against inspected primary sources ([research.md](../../core/contracts/research.md)), verify freshness, check disconfirming evidence, and reject fabricated citations.
  - *Type 3 (Strategic / Craft Peer Critique):* Grade cold against goals and the Contrastive Rubric (*Amateur / AI-Slop vs. Top-1% Practitioner*), plus a hostile Red-Team pass on fragile assumptions.

*Done when:* Every requirement, edge case, and rubric item has an evidence-backed binary pass/fail finding.

## Step 4: Emit `AUDIT.md` & Enforce Loop Bounds
Write `AUDIT.md` matching [audit.md](../../core/contracts/audit.md) (`validateContract(..., 'audit')` in [gates.mjs](../../core/lib/gates.mjs)):
- `## Verdict`: First line states `PASS`, `FAIL`, or `ESCALATE` with Loop 1 count (`attempt 1/2` or `attempt 2/2`; `spec-gate` for Phase 5).
- `## Truth Class & Evidence Checked`: Truth Class (`Type 1`/`Type 2`/`Type 3`), post-edit commands run, diff scope verified, and observed results.
- `## Findings & Dispositions`: Prefix each finding with `PROPOSE FIX | CONTEST | ESCALATE | DECLINE` plus file/line or source proof (`None` if `PASS`).
- `## Required Actions`: Minimal fixes (`FAIL` `attempt 1/2`), Loop-2 escalation (`ESCALATE` on premise break, `attempt 2/2` repeat failure, or scope/permission breach per [chunk-state.schema.json](../../core/schemas/chunk-state.schema.json)), or promotion targets (`PASS`).

*Done when:* `AUDIT.md` passes all four `audit.md` sections with zero banned flattery/apologies, disposition tags on every finding, and Loop-1 `<= 2` enforced.
