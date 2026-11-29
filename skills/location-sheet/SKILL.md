---
name: location-sheet
description: Build a reusable location sheet on the canvas — space identity, entrances, fixed anchors, materials, and repeatable views with time/weather/stage variants, so shots in the same place actually share one geography. Use for 场景设定 / 地点设定 / 空间方位 / 场景一致性 / 场景参考图 / 地点三视图. Prefer character-sheet for people, prop-and-state for handled objects, and storyboard-from-script for shots.
description_zh: 场景/地点设定：空间身份、固定锚点、可复用视图与时段/天气/陈设变体
tags: canvas, location, scene, continuity, image, reference
---

# Location sheet

Use this skill when the same place appears in more than one shot and the audience
must believe it is the same space: "给餐厅做场景设定", "这个地点的方位要固定",
"做几张场景参考图". The deliverable is one `地点 · <name>` text anchor plus a small
set of image nodes: one establishing frame and 2–4 repeatable views.

If the request is only "拆镜头", use `storyboard-from-script`; if it is a character,
use `character-sheet`; if it is a handled object, use `prop-and-state`.

## 0. Read the canvas first

1. `canvas_get` — version, existing nodes, any `地点 · <name>` / `场景锚点` text.
2. `canvas_search_nodes` with the location name or `LOC-` if the canvas is large.
3. Reuse an existing location anchor instead of creating a second one; one place
   gets one identity.

## 1. Extract the geography before the atmosphere

From the script, record only what is stated or accepted:

| fact | example |
| --- | --- |
| interior / exterior, boundary | 室内，只有一扇临街的门 |
| zones and relative position | 柜台在右，后厨门在柜台后，客座沿左墙 |
| entrances / exits | 临街门、后厨门；没有后窗 |
| fixed anchors | 红色塑料凳、玻璃柜台、墙上挂钟 |
| materials / scale | 水磨石地面、铝框玻璃、层高偏低 |
| time / weather / light with a cause | 夜，雨，门头灯 + 后厨暖光 |

Rules:

- "潮湿、压抑、旧" is atmosphere, not geography. It cannot replace "门朝街、柜台在右".
- Do not invent a new door/window that a later chase or reveal would need to obey.
- Position anchors relative to each other or by the room's own compass (north door,
  window facing the river). Save screen-left/right for a named view.

## 2. Write the anchor text node

Create `地点 · <name>` with:

```text
地点：<name>（内/外）
空间：<zones and relative positions>
出入口：<entrances/exits>
固定锚点：<three to five anchors that must survive every view>
材料/尺度：<materials, ceiling, floor, key dimensions>
LOCK-LOC-<NAME> · 锁面：<prompt-language phrase for the anchors>
```

Example:

```text
地点：老周面馆（内）
空间：临街门在画面南侧；柜台沿右墙，后厨门在柜台后；客座沿左墙，四张方桌。
出入口：临街门、后厨门；无后窗。
固定锚点：红色塑料凳、玻璃柜台、墙上圆形挂钟、门口雨帘。
材料/尺度：水磨石地面、铝框玻璃、层高偏低。
LOCK-LOC-NOODLE · 锁面：red plastic stools, glass counter on the right, round wall clock,
rain curtain at the street door
```

## 3. Plan the views

| node | content |
| --- | --- |
| `地点锚点` (image) | establishing wide, the main viewing direction |
| `VIEW · 门内` | from inside toward the street door; door + rain curtain |
| `VIEW · 柜台` | from the guest side toward the counter/back kitchen |
| `VIEW · 客座` | from the counter toward the tables and left wall |
| `VIEW · 夜雨` (optional) | same geography, changed weather/time/stage |

Rules:

- A view is "from where, toward where", not a random pretty angle. Put that in the
  label or prompt: `VIEW · 从客座看向柜台`.
- Keep the same fixed anchors and their relative positions in every view. A clock
  that moves walls between views is a review finding, not a variant.
- State variants (night, rain, after the fight) keep the geography and change only
  the declared state. Never move a wall to make a picture.
- Do not ask for a technical floor plan unless the user explicitly wants one; image
  models are unreliable at measured plans. A readable establishing frame is better.

## 4. Wire the sheet

1. Create `地点 · <name>` (text) first.
2. Create the anchor and views; label them with `LOC-…` / `VIEW-…` and the place name.
3. Wire the text anchor ──`prompt`──▶ every view (one shared geography line).
4. If the user's image model accepts reference images, wire `地点锚点`
   ──`reference_image`──▶ each view; check `canvas_generation_options` first.
5. Copy the `LOCK-LOC` surface into every shot prompt that shows the place. A
   storyboard prompt that invents "a back window" breaks the sheet.
6. Group the sheet with `canvas_group_nodes` and label it `地点 · <name>`.

## 5. Confirm and run

Show the view plan (count, directions, variants, overwrite) and ask. Use
`canvas_preflight({ mode: "selected", nodeIds: [...] })`; run the anchor first, then
the views. Do not start shot generation in the same turn unless the user asked.

## 6. Report and hand off

Report the anchor, the views, the lock line and any place the script left ambiguous.
Hand shots to `storyboard-from-script` / `episode-pipeline`; hand handled objects
to `prop-and-state`; hand style decisions to `look-development`.

## References

- `references/location-views.md` — view recipes, a worked example and common errors.
