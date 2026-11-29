---
name: episode-pipeline
description: Plan and build one short-drama episode on the canvas — lock the episode brief, split beats into shots, create text/image/video nodes with continuity locks, then preflight and run after explicit confirmation. Use for 第1集 / 整集短剧 / 从剧本到视频 / 单集统筹 / 一集分镜与出片. Prefer storyboard-from-script when the user only wants shots split, character-sheet for a single character sheet, and canvas-consistency-review for review.
description_zh: 单集短剧统筹：剧本 → 分镜表 → 图片/视频节点链，含连续性锁、预检与确认后运行
tags: canvas, short-drama, episode, storyboard, image, video, workflow
---

# Short-drama episode

Use this skill when the user wants **one episode** built end to end on the canvas:
"把第 1 集做成短剧", "从这段剧本到图再到视频", "整集统筹", "一集 60 秒".
The deliverable is one canvas group: episode text anchors, one image node per shot,
optional video nodes wired from the images, and a shot table the user can read.

If the user starts from a **novel or long source** with no episode script yet, use
`novel-to-script` first; this skill starts from an accepted script or premise.
If the request is only "拆成分镜" or "做角色设定图", use `storyboard-from-script` or
`character-sheet` instead. If the request is "审一下", use `canvas-consistency-review`;
this skill builds, it does not review its own work.

## 0. Read the canvas first

1. `canvas_get` — record `version`, existing nodes and labels.
2. Look for reusable anchors before creating anything:
   - `EP… · 设定` / `风格锚点` text nodes → reuse the style line.
   - `角色 · <name>` text or image nodes → reuse the identity paragraph.
   - `地点 · <name>` / `道具 · <name>` nodes → reuse the existing sheet.
   - existing `EP…` group → extend it instead of making a parallel one.
3. `canvas_search_nodes` with the episode prefix if the canvas is large.
4. Do not delete or rewire existing nodes unless the user asked.

## 1. Lock the episode brief

Write one text node `EP001 · 设定` containing only facts the user gave or accepted:

| field | example |
| --- | --- |
| episode / target duration | `EP001 / ~60s` |
| aspect ratio | `9:16` |
| prompt language | `English prompts, Chinese report` |
| visual style | `live-action, teal night, 35mm` |
| cast | `阿澈, 林姐` |
| ending beat | `他把工牌放回桌上` |

Ask **only** for a field that changes the output and cannot be inferred. Do not ask
for schema, ids or storage details. If the user supplied a script, put the source
scene text in `EP001 · 剧本` (text node) verbatim; this skill does not rewrite the story.

## 2. Make the shot table

Write `EP001 · 分镜表` (text node) before creating media nodes. One row per shot:

| shot | scene | action (start → end) | size | camera | light | sec | dialogue |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | 餐厅 | 他站在门口，手扶着半开的门 → 抬眼看向经理 | 中景 | 固定 | 暖黄吊灯 | 4 | — |
| S02 | 餐厅 | 经理把账单推过来 → 他低头看表 | 近景 | 缓推 | 冷白顶光 | 3 | "四个号？" |

Rules:

- A shot is one camera setup, not one sentence. Keep 2–5 seconds per shot; sum the
  `sec` column and compare it with the target before building.
- A shot table is a plan, not a schema: if the user asks for 8 shots, deliver 8.
- Every shot must have a visible start state and end state; "she enters and argues"
  is two shots or one shot with a visible start frame.
- No shot without a source beat; no beat silently dropped. If a beat is intentionally
  cut, say so in the report.

## 3. Lock identity and continuity

Read `references/continuity-lock.md` before writing prompts. In short:

- Write one identity paragraph per character, e.g. `阿澈：27岁，短黑发，…，黑色短皮夹克…`.
  Keep it in `角色 · 阿澈` (text); reuse it verbatim.
- Turn the parts that must survive a cut into a checkable phrase:
  `LOCK-ACHE-JACKET《黑色短皮夹克》· 锁面：black cropped leather jacket, silver zipper`
- Copy the **lock surface phrase** into every shot prompt for that character, and
  keep it identical. State changes (wet hair, blood, torn sleeve) become a separate
  `LOCK-…-STATE` line used only from the shot where the change is visible.
- If a character-sheet image exists, wire it with `reference_image` **only when**
  `canvas_generation_options` shows the selected model accepts references; otherwise
  the lock phrase is the source of truth.
- If the episode has no accepted `风格锚点`, hand off to `look-development` first.
  Rooms and handled objects belong to `location-sheet` and `prop-and-state`; this
  skill reuses their anchors rather than inventing a second geography or prop.

## 4. Build the graph

Recommended node plan for `EP001`:

| node | type | content |
| --- | --- | --- |
| `EP001 · 设定` | text | brief table |
| `EP001 · 剧本` | text | source scene text (if given) |
| `EP001 · 分镜表` | text | shot table |
| `EP001 · 风格锚点` | text | style line, identical for every shot |
| `角色 · <name>` | text | identity paragraph + lock lines |
| `地点 · <name>` | text | optional; reuse `location-sheet` when the place recurs |
| `道具 · <name>` | text | optional; reuse `prop-and-state` when an object is handled |
| `EP001 · S01…` | image | frozen start frame + lock phrase + style line |
| `EP001 · M01…` | video | start → end motion, duration, first_frame from S01 |

Image prompt shape:

```
{主体与动作的冻结帧}，{景别}，{机位/视角}，{光线}，{环境}，{LOCK 锁面}，{风格}。
no text, no watermark, no logo.
```

- Image prompts describe **one frozen frame**, never the motion.
- Video prompts describe **what changes from the first frame to the last**, plus
  `duration` and camera movement. Do not repeat the full still description.
- Use `canvas_generation_options` before `canvas_update_node` for `size` / `ratio` /
  `duration`; the allowed values depend on the model.
- Keep one style line for the whole episode; do not let individual shots invent a
  different film stock or color grade.

Tool shape for one shot (repeat with the version returned by the previous call):

```text
canvas_add_node({
  expectedVersion: 7,
  type: "image",
  position: { x: 320, y: 640 },
  data: {
    label: "EP001 · S01 · 全景 · 4s",
    prompt: "<frozen frame + identity core + lock surface + style>"
  }
})
```

Set `model` / `params` only after `canvas_generation_options` tells you what the
canvas/model accepts; do not copy a model name from another project.

### Layout and wiring

- Put anchors on the left at `x: 0`; scene rows at `y = 640 + sceneIndex * 760`.
- Shots in reading order: `x = 320 + shotIndex * 300`.
- Wire `EP001 · 风格锚点` ──`prompt`──▶ each image node.
- Wire each image ──`first_frame`──▶ its video node.
- When the user wants several references on one shot, use `reference_image` edges
  and check the model's allowed roles first.
- After the episode is built, `canvas_group_nodes` with label `EP001` (only root nodes;
  group children cannot be grouped again).

### Build discipline

1. `canvas_add_node` one node at a time; labels must be unique and start with `EP001`.
2. Pass `expectedVersion` from the **previous response** every time; on a version
   conflict, `canvas_get`, re-apply, retry once.
3. Prefer small edits over one giant rewrite; a failed call should cost one node.
4. Do not invent media URLs, ids, durations or model names.

## 5. Preflight, confirm, then run

1. `canvas_preflight({ mode: "selected", nodeIds: [image ids] })`.
2. Show the user a compact table: shot count, total `sec`, image targets, overwrite
   count, `canRun`, blockers and warnings.
3. If `canRun` is false, fix the reported blocker (missing generation config, active
   run, unknown node) before asking again. Never "try it anyway".
4. Ask for explicit confirmation for **this** run; do not treat "继续" or a previous
   batch as confirmation.
5. Run images first with `canvas_run({ mode: "selected", nodeIds: [image ids] })`.
   The canvas agent will ask for a single-use approval; wait for the user.
6. Poll `canvas_run_status` no faster than every few seconds. Run videos only after
   the user has seen the image results and asked for them.
7. If a node fails, read its `error` and fix the prompt or params; do not re-run the
   whole episode to retry one node.

## 6. Report and hand off

Report:

- episode id, canvas version, number of images/videos and total duration
- which anchors were reused vs created, and any cut beat
- preflight result and what was actually run (images only / images + videos)
- the next smallest step (fix one shot, run videos, or request a review)

Hand review to `canvas-consistency-review`; hand single-shot rewrites to
`storyboard-from-script`; hand a new character to `character-sheet`; hand rooms,
tracked props and style direction to `location-sheet`, `prop-and-state` and
`look-development`.

## References

- `references/episode-plan.md` — a 60-second, three-scene worked example.
- `references/continuity-lock.md` — identity, lock lines, state variants and fixes.
