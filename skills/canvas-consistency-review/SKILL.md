---
name: canvas-consistency-review
description: Read-only review of a short-drama episode on the canvas — identity and wardrobe continuity, shot coverage, prompt hygiene, reference wiring and run readiness. Reports findings and required fixes only; never edits the graph. Use for 审查画布 / 检查一致性 / 审片 / 审分镜 / 跑图前检查. For building the episode use episode-pipeline; for one character sheet use character-sheet.
description_zh: 画布短剧审查：角色一致性、镜头覆盖、提示词、连线与运行就绪，只出问题不改图
tags: canvas, short-drama, review, continuity, consistency, quality
---

# Canvas consistency review

Use this skill when the user asks to check an episode that already exists on the
canvas: "审一下这集", "检查人物有没有崩", "跑图前帮我看一遍", "看看分镜和提示词".
The deliverable is a written review: findings, evidence, impact, required result and a
verdict. It is **read-only** — the reviewer never changes the graph.

## 0. Hard boundary

Allowed tools:

- `canvas_get`
- `canvas_get_node`
- `canvas_search_nodes`
- `canvas_generation_options`
- `canvas_preflight`
- `skills_list` / `skills_read`

Do **not** call `canvas_add_node`, `canvas_update_node`, `canvas_delete_nodes`,
`canvas_connect`, `canvas_disconnect`, `canvas_set_selection`, `canvas_group_nodes`,
`canvas_ungroup`, `canvas_run` or `canvas_run_cancel`. If something needs fixing,
write the required result and hand it to the owning skill (`episode-pipeline`,
`storyboard-from-script`, `character-sheet`, `location-sheet`, `prop-and-state`,
`look-development`).

Do not "fix while reviewing". A review that silently edits the graph hides the very
drift the user asked you to find.

## 1. Select the scope

Ask for or infer one of:

- `episode` — the whole `EP…` group
- `characters` — identity, wardrobe, state variants
- `board` — shot coverage, order, durations
- `prompts` — image/video prompt hygiene
- `wiring` — edges, roles, references, orphan nodes
- `readiness` — `canvas_preflight` result before a paid run

For a full episode review, read `references/review-rubric.md` first. For a single
scope, read only the matching section.

## 2. Gather evidence

1. `canvas_get` — `version`, nodes, edges, labels, statuses.
2. `canvas_search_nodes` with the episode prefix if the graph is large.
3. `canvas_get_node` for nodes whose detail is needed; read `data.prompt`, `data.text`,
   `data.model`, `data.params`, `data.url`, `data.status`.
4. `canvas_generation_options` for each model/params combination in question.
5. `canvas_preflight({ mode: "selected", nodeIds: [...] })` for readiness scope.

Quote exact text from node data in findings. "Prompt looks inconsistent" is not a
finding; `S04 says "a dark jacket" while S01 uses "black cropped leather jacket"` is.

## 3. Rules

Class meanings:

- `structural` — mechanically checkable from node data/edges; a violation blocks the run
- `reviewed` — requires reading the creative intent; a violation blocks until resolved
- `craft` — a default that can be overridden by an explicit creator choice

| ID | Class | Check |
| --- | --- | --- |
| CR-01 | structural | Each character has exactly one identity anchor node; every prompt that shows them carries the same identity phrase. |
| CR-02 | structural | Every visible locked item carries its exact `锁面`; state lines are scoped to the shots where the state is visible. |
| CR-03 | reviewed | Every source beat has a shot; no orphan shots; the shot order tells the intended story. |
| CR-04 | structural | Text→image uses `prompt`/`context`; image→video uses `first_frame`/`last_frame`; image→image references use `reference_image`; no invalid edge roles. |
| CR-05 | reviewed | Image prompts describe a frozen frame; video prompts describe start→end motion; no text/watermark/logo requests; one style line across the episode. |
| CR-06 | structural | `canvas_preflight` has no blockers; overwrite targets and missing generation config are disclosed. |
| CR-07 | structural | No duplicate anchors, conflicting identities, dangling nodes, or repeated nodes created for the same shot. |
| CR-08 | craft | Shot count and durations serve the beat, not a fixed recipe; the episode does not add unmotivated characters or events. |
| CR-09 | structural | Every recurring location has one `地点 · <name>` anchor; views name from→toward, keep entrances and fixed anchors, and invent no doors/windows. |
| CR-10 | structural | Every tracked prop has one `道具 · <name>` anchor; identity and state are separate, state lines are scoped, and readable text/contents/knowledge stay consistent. |

Severity:

- **Blocker** — a structural/reviewed violation; running would waste credits or produce
  a wrong episode.
- **Major** — a real continuity/coverage problem that can be fixed locally.
- **Minor** — a craft suggestion the user may accept or ignore.

## 4. Finding format

```markdown
## Blocker · REV-001 · S04 外套与锁面不一致
- Nodes: EP001 · S04 (img_123), 角色 · 阿澈 (txt_9)
- Evidence: S04 prompt says "a dark jacket"; the anchor lock is
  `LOCK-ACHE-JACKET · black cropped leather jacket, silver zipper`.
- Impact: S04 breaks identity with S01/S02; the regeneration will read as a different
  costume.
- Required result: S04 uses the exact lock surface (or the anchor is updated once and
  every dependent shot is revised).
- Rule: CR-02 · structural
```

Rules for writing findings:

- One finding = one fixable problem; do not combine five issues into one row.
- Reference nodes by label **and** id.
- Evidence is a short exact quote, not a paraphrase.
- The required result describes the end state, not a step-by-step edit.
- Do not assign a fix to yourself; name the owning skill.

## 5. Verdict and handoff

End with:

```text
Verdict: PASS | REVISE | BLOCKED
Blockers: n · Major: n · Minor: n
Next: <smallest next action> (owner: episode-pipeline / storyboard-from-script / character-sheet)
```

- `PASS` — no blocker and no major finding.
- `REVISE` — findings exist but the episode is fixable.
- `BLOCKED` — the run cannot start (preflight blocker, missing generation config, or
  an unresolved identity conflict).

If the user only wants a verbal opinion, reply with the findings and skip creating a
review node. Never create a "review" text node unless the user asked to keep it.

## References

- `references/review-rubric.md` — detailed checks, examples and a sample review.
