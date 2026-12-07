---
name: cyorg-init
description: Onboards or updates Founder calibration in ~/.cyorg/ (FOUNDER.md, COFOUNDER.md, config.json) and scans local tools into CAPABILITIES.md. Use when ~/.cyorg/ is missing, the user runs /cyorg-init, pastes a bio for onboarding, or updates Gears, briefing style, budget posture, or permissions. Do not use for venture chunk execution (use cyorg-run) or specialist charter creation (use cyorg-hr).
---

# CYORG Founder Calibration (`cyorg-init`)

Calibrate Founder defaults in `~/.cyorg/` so every venture applies calibrated Gears, blind-spot translation, and permission boundaries deterministically.

## Step 1: Audit Global State & Schema
Read [ORG_PRINCIPLES.md](../../core/ORG_PRINCIPLES.md), [AGENTS.md](../../rules/AGENTS.md), and [founder-config.schema.json](../../core/schemas/founder-config.schema.json). Inventory existing `~/.cyorg/` files (`FOUNDER.md`, `COFOUNDER.md`, `config.json`, `CAPABILITIES.md`, `ORG_PRINCIPLES.md`); keep existing files untouched until Founder approval.

*Done when:* Global file inventory and [founder-config.schema.json](../../core/schemas/founder-config.schema.json) constraints are loaded.

## Step 2: Run 5-Signal Intake or 10-Second Bio-Drop Shortcut
Choose the intake path matching Founder input:
- **10-Second Bio-Drop Shortcut:** If the Founder pastes a bio, LinkedIn blurb, or context summary, infer mastery vs. blind-spot domains into a draft **5-Signal Table** + **3-Gear Map** (`mentor` / `mentor_with_human_flag`, `peer`, `autonomous_exec`) with sensible defaults for gaps, and ask once to confirm.
- **Crisp 5-Signal Diagnostic Intake:** Otherwise collect only the 5 behavioral signals in one compact turn:
  1. **Mastery Domains:** Strengths needing zero basics -> `competence: "mastery"`, `defaultGear: "peer"`.
  2. **Blind Spots (Learn vs. Delegate):** Weak areas split into *Learn* (`mentor` / `mentor_with_human_flag`) vs. *Delegate* (`autonomous_exec` + `jargonInBlindSpots: "minimize-plain-language"`). Map moderate fluency to `familiar`.
  3. **Briefing & Bluntness Style:** Set `founder.briefStyle` (`concise-executive` | `walkthrough` | `detailed`) and `founder.pushbackBluntness` (`direct` | `diplomatic` | `relentless`).
  4. **Compute & Budget Posture:** Set `budget.posture` (`lean` | `balanced` | `max_rigor`), `budget.modelRouting`, and `requireApprovalForExternalSpend: true`.
  5. **Personal Red Lines (Optional):** Non-negotiable ethics or brand boundaries appended only if requested to `~/.cyorg/ORG_PRINCIPLES.md`.

*Done when:* All 5 signals map cleanly to valid schema enums and domain Gears.

## Step 3: Draft Global Files & Config
Prepare exact drafts before writing disk:
- **`~/.cyorg/FOUNDER.md` (~400 tokens):** Encode the 5 Signals, domain-to-3-Gear rules (`Mentor / Guide`, `Peer / Challenger`, `Autonomous Executive`), blind-spot plain-language rules, and conversational per-chunk Gear override rule.
- **`~/.cyorg/COFOUNDER.md`:** Encode blind-spot translation (plain-language trade-offs and Proof-of-Reality), strategic premise challenge, and Layer 1 anti-flattery enforcement from [ORG_PRINCIPLES.md](../../core/ORG_PRINCIPLES.md).
- **`~/.cyorg/config.json`:** Match [founder-config.schema.json](../../core/schemas/founder-config.schema.json) (`schemaVersion: "1.0.0"`, `budget` caps `maxCoalitionSize: 5`, `maxStopRetries: 2`, `maxConsecutiveToolErrors: 5`, `hotIndexTokenLimit: 2000`, and `permissions`: `gitPush: "allow"`, with `gitForcePush`, `fileDelete`, `toolOrMcpInstall`, `externalSpend`, and `constitutionEdit` all `"force_ask"`).

*Done when:* Drafted files satisfy every required field, enum, and permission default.

## Step 4: Trigger Initial Capability Scan (`cyorg-ops`)
Invoke `cyorg-ops` in read-only scan mode to populate `~/.cyorg/CAPABILITIES.md` with local skills, MCPs, and CLIs. List missing tools solely as optional suggestions; execute zero silent installs.

*Done when:* Initial `~/.cyorg/CAPABILITIES.md` inventory is staged without installing external tools.

## Step 5: Confirm Plain-English Defaults & Commit
Present one concise plain-English summary covering domain Gears, communication style, budget posture, permission rules (auto-running routine work and standard `git push` while pausing for file deletes, force-push, installs, external spend, and config/constitution edits), and scanned capabilities. Write `~/.cyorg/` files only after single Founder confirmation, then validate `config.json` parses against [founder-config.schema.json](../../core/schemas/founder-config.schema.json).

*Done when:* Founder confirms defaults, `~/.cyorg/` files exist on disk, and `config.json` passes schema validation.
