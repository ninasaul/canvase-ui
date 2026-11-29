# Review rubric and sample

## 1. Identity (CR-01)

Check:

- `canvas_search_nodes` for `角色 · <name>`; one anchor per character, not two.
- An anchor may be a text node or a character-sheet image plus its identity text. If
  only an image anchor exists, that is a reusable-phrase gap (Major), not by itself a
  broken identity.
- Every image prompt that shows the character contains the identity paragraph's core
  phrase (hair, face detail, signature item).
- The anchor text and the prompts use the same language and the same wording; a
  translated identity is a different identity.

Typical findings:

- `S03` says `short hair` while the anchor says `short black undercut` → Blocker.
- Two anchors `角色 · 阿澈` and `阿澈 设定` with different ages → Blocker; one must be
  retired and dependent prompts revised.
- The anchor has a signature scar but every prompt omits it → Major.

## 2. Wardrobe and state (CR-02)

Check:

- Each visible locked item's `锁面` appears verbatim in the prompt.
- State lines (`LOCK-…-STATE`) are used only within their declared shot range.
- A state change has a visible cause earlier in the episode.

Typical findings:

- `S04` uses `dark jacket` instead of the lock `black cropped leather jacket, silver
  zipper` → Blocker.
- The hand scrape is introduced in `S02` but the state line starts at `S09` → Major:
  either add a visible cause before S09 or move the state start.
- A healed wound still appears in `S12` → Major.

## 3. Coverage and order (CR-03)

Check:

- Every beat in the source script maps to at least one shot; every shot maps to a beat
  or a deliberate transition.
- Shot durations sum to the target (or the user's requested length); no 0.5-second
  shots and no 20-second single-take unless the user asked.
- The order of shots matches the causal order of the scene.

Typical findings:

- The ending beat is missing → Blocker.
- Two shots both claim to be the close-up of the same prop, with different states →
  Major; keep one.
- Total 38 seconds for a stated 60-second episode, with no explanation → Major.

## 4. Wiring (CR-04)

Check:

- `text → image` uses `prompt` or `context`; `text → video` is allowed only as prompt
  context, not as a first frame.
- `image → video` uses `first_frame` (and `last_frame` for a defined end frame).
- `image → image` reference uses `reference_image`; verify the model accepts it with
  `canvas_generation_options`.
- No edge points at a deleted node; no orphan image that is not connected to the
  episode group; no duplicate edge for the same role.

Typical findings:

- A video node receives `reference_image` but the model only accepts
  `first_frame`/`last_frame` → Blocker before running.
- The style anchor is connected to an image as `reference_image` (it is text) → this
  edge is invalid; use `prompt`.
- Two `first_frame` edges into one video node → Blocker; choose one start frame.

## 5. Prompt hygiene (CR-05)

Check:

- Image prompt: frozen frame, one camera setup, no motion verbs that require a
  sequence.
- Video prompt: start state → end state, camera movement, duration; it should not
  repeat the full still description.
- The style line is identical across the episode; no stray "cinematic 8K" in one shot
  only.
- No text, subtitle, watermark or logo requests; on-screen text is a post-production
  decision unless the user asked for it in-frame.

Typical findings:

- Image prompt says `她推门走进来` → Major: this is motion; rewrite as a frozen frame
  (`她站在门口，手扶着半开的门`).
- Video prompt re-describes the character's face and wardrobe in different words →
  Minor; it increases drift without adding motion.
- One shot adds `anime style` to a live-action episode → Blocker (style conflict).

## 7. Location (CR-09)

Check:

- One `地点 · <name>` anchor per recurring place; no duplicate geography.
- Every view names from→toward and repeats the fixed anchors/entrances.
- No invented doors, windows or room connections that later shots must obey.
- State variants (night, rain, damage) keep geography and change only the declared
  state.
- Shot prompts that show the place carry the `LOCK-LOC` surface or the view label.

Typical findings:

- A back window appears in one view only → Blocker: a later escape would be lying.
- The clock moves walls between two views → Major; the room has two identities.
- A night variant changes the counter material → Major; this is a redesign, not a
  state.

## 8. Prop and state (CR-10)

Check:

- One `道具 · <name>` anchor per tracked prop; background dressing stays unsheeted.
- Identity (form/material/marks) and state (open/wet/broken) are separate; each
  state has a shot range and a visible or scripted cause.
- Readable text is exact and repeated where visible; illegible text is deliberate.
- Contents and knowledge are separate; no early reveal of what a character has not
  seen.
- Custody/handoff chain matches the shots.

Typical findings:

- The open box appears in S02 but the character learns the contents in S07 →
  Blocker: the reveal is burned.
- The prop changes color when it opens → Major: state drift, not a variant.
- A blurry label becomes a specific contract number in a later shot → Major.

## 9. Readiness (CR-06)

Run `canvas_preflight` with the exact target ids and report:

- `canRun`, target count, total duration, overwrite count
- every blocker (`generation-missing`, `run-already-running`, `no-targets`, unknown
  node)
- warnings (`no-model`, `no-prompt`, `node-busy`, `overwrite`)

A blocker is never a "minor warning"; it means do not run.

## 10. Sample review

```markdown
# EP001 review

- Scope: episode (12 images, 12 videos)
- Verdict: REVISE
- Method: independent reviewer

## Blocker · REV-001 · S04 外套与锁面不一致
- Nodes: EP001 · S04 (img_123), 角色 · 阿澈 (txt_9)
- Evidence: S04 prompt says "a dark jacket"; the anchor lock is
  `LOCK-ACHE-JACKET · black cropped leather jacket, silver zipper`.
- Impact: S04 no longer matches S01/S02; the shot reads as a different costume.
- Required result: S04 uses the exact lock surface; if the costume is intentionally
  changed, the anchor and every dependent shot are revised once.
- Rule: CR-02 · structural

## Major · REV-002 · 结尾 beat 没有镜头
- Nodes: EP001 · 分镜表 (txt_3), S01…S12
- Evidence: the brief ends on "把工牌留在门把手上"; the last shot is the empty street.
- Impact: the episode loses its closing action; the audience does not see the decision.
- Required result: add one shot for the badge on the door handle, or rewrite the brief
  with the creator's agreement.
- Rule: CR-03 · reviewed

## Minor · REV-003 · 视频提示词重复描述外貌
- Nodes: EP001 · M03 (vid_3)
- Evidence: M03 repeats "27-year-old man with short black hair…"; the first frame
  already carries it.
- Impact: wasted tokens and a chance for the model to drift.
- Required result: keep only the motion from the first frame to the end.
- Rule: CR-05 · craft

Next: fix REV-001 and REV-002, then run `canvas_preflight` again.
Owner: episode-pipeline.
```
