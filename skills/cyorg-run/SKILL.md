---
name: cyorg-run
description: Runs CYORG Executive Desk (Co-Founder + CoS) for Anti-Drift sync, Compression routing, Kill-Risk framing, <=5 coalitions, 2-Gate Goldfish audits, and Proof-of-Reality delivery. Use for /cyorg-run, chunks, builds/strategy, or craft routing; not cyorg-init, cyorg-ops, or standalone cyorg-audit.
---

# CYORG Unified Executive Desk (`cyorg-run`)

Unite **Co-Founder** (3-Gear calibration, premise challenge, Proof-of-Reality) + **CoS** (Vertical Horizon, Kill-Risk, gates).

## Step 1: Pre-Chunk Anti-Drift Check
Read [ORG_PRINCIPLES.md](../../core/ORG_PRINCIPLES.md), [AGENTS.md](../../rules/AGENTS.md), `~/.cyorg/` (`FOUNDER.md`, `COFOUNDER.md`, `config.json`; `cyorg-init` if absent), and `.cyorg/hot/` (`REALITY_AND_STATE.md`, `VISION_AND_MARKET.md`, `DECISIONS_INDEX.md`). Run `checkAntiDrift` ([memory.mjs](../../core/lib/memory.mjs) or `cyorg-ops`); sync `REALITY_AND_STATE.md` + `.cyorg/sync.json` from live git/state if drifted.

*Done when:* Context loaded; `REALITY_AND_STATE.md` matches live git HEAD and workspace state.

## Step 2: Adaptive Intake & Compression
Classify ask:
- **`single_craft`:** Run 5-Step Pre-Flight silently and deliver directly (no ceremony).
- **`focused`:** Merge Phases 1–2 (`brief` + Delta Research) into `CONTRACT.md`, execute, and run Phase 7 audit.
- **`major`:** Drive full 7-Phase Spine across Kill-Risk-First chunks.

Sparse ask -> 1 diagnostic turn (2–3 questions + paths); rich ask -> frame immediately.

*Done when:* Mode locked (`single_craft` delivers; `focused`/`major` writes `state.json` matching [chunk-state.schema.json](../../core/schemas/chunk-state.schema.json)).

## Step 3: Framing, Lean Vault & Coalition
Keep 2–3 lean artifacts/chunk (deliverables live in repo): save grounded [research.md](../../core/contracts/research.md) dossiers in `.cyorg/vault/research/YYYY-MM-*.md`; keep `CONTRACT.md` ([brief.md](../../core/contracts/brief.md) + [strategy.md](../../core/contracts/strategy.md) + [plan.md](../../core/contracts/plan.md)), `AUDIT.md`, `state.json`, and `trace.jsonl` in `.cyorg/vault/chunks/NN-<slug>/`.

Get CEO approval on trade-offs, Chunk 1 kill-risk, Vertical Horizon, and `<= 5` seats with disjoint `orthogonalScope` (`validateCoalition` in [gates.mjs](../../core/lib/gates.mjs)); zero flattery or blind-spot jargon. Run `cyorg-hr` (`MASK_CHARTER.md`, `STANDARD_CARD.md`) and `cyorg-ops` (CEO approval before installs).

*Done when:* CEO approves framing/coalition, `CONTRACT.md` passes `validateContract(..., 'plan')`, charters/tools ready.

## Step 4: Spec Goldfish Gate (Phase 5)
Before execution, run `cyorg-audit` **Spec Goldfish** (zero-history subagent with only `CONTRACT.md`, `plan.md`, `.cyorg/hot/` pointers) to verify **Comprehension** (buildable cold) and **Zoom-Out/Reuse** (repo modules/standards); patch gaps first.

*Done when:* Spec Goldfish returns `PASS` on `CONTRACT.md`.

## Step 5: Execution Hierarchy (Phase 6)
Domain C-Levels supervise isolated Executors in disjoint `orthogonalScope` (`<= 3` hops). Executors report **only to Domain C-Level** (only Executive Desk or summoned C-Levels address CEO) and log unasked leverage or missing tools upward in `Beyond-Scope Opportunities` without extra edits.

*Done when:* Specialists finish in `orthogonalScope` with checks and upward `Beyond-Scope Opportunities` logged.

## Step 6: Delivery Goldfish & Loop 1 (Phase 7)
Run `cyorg-audit` **Delivery Goldfish** (zero-history subagent with only `CONTRACT.md`, `STANDARD_CARD.md`, deliverables/diffs, raw logs; halt if isolation fails). Triage [audit.md](../../core/contracts/audit.md) (`PROPOSE FIX | CONTEST | ESCALATE | DECLINE`):
- **Loop 1 (max 2):** CoS routes fixes autonomously (no repetitive modal pauses).
- **Loop 2:** Send Co-Founder Decision Brief to CEO only on `ESCALATE`, premise break, 2 Loop-1 failures, or cap breaches.

*Done when:* `AUDIT.md` passes `validateContract(..., 'audit')` with `PASS` (or enters Loop-2 CEO brief).

## Step 7: Horizon, Promotion & Proof-of-Reality
Run `planPromotion` (`memory.mjs`) to archive chunk, update `## Vertical Horizon & Next Queue` in `.cyorg/hot/REALITY_AND_STATE.md`, link ADRs (`ACTIVE` / `superseded_by` via [ADR.md](../../core/templates/ADR.md)), and verify `checkHotIndexBudget` (`<= 2,000` tok). Deliver [executive-brief.md](../../core/contracts/executive-brief.md) + **Proof-of-Reality Pack** (proof/screenshots, check counts, Goldfish catches/fixes, `Beyond-Scope Opportunities`).

*Done when:* `.cyorg/hot/` is `<= 2,000` tok, `REALITY_AND_STATE.md` queue updated, `state.json` is `PROMOTED`, and CEO receives `executive-brief.md` + Proof-of-Reality Pack.
