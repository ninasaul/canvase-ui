---
name: prop-and-state
description: Build prop plates and state variants on the canvas for objects that are handled, read, transferred or must stay continuous — identity, readable text, contents vs who knows, custody and state changes across shots. Use for 道具设定 / 关键道具 / 道具状态 / 道具一致性 / 道具参考图. Prefer location-sheet for rooms and character-sheet for people.
description_zh: 道具与状态设定：持续身份、可读文字、内容物与人物认知、状态变化
tags: canvas, prop, continuity, image, reference
---

# Prop and state

Use this skill when an object matters beyond set dressing: "给这只铁皮匣做道具设定",
"关键道具要跨镜传递", "道具上的字要能读出来". The deliverable is one
`道具 · <name>` text anchor, a prop plate, and only the state variants the story
actually needs.

Do not make a sheet for every cup and chair. Background dressing stays in the
location sheet; a prop earns a sheet when the audience must recognize it, read it,
see it handled, or follow it across a cut.

## 0. Read the canvas first

1. `canvas_get` — version, existing nodes, any `道具 · <name>` / `PROP-` labels.
2. `canvas_search_nodes` with the prop name if the canvas is large.
3. Reuse an existing prop anchor; one object gets one identity.

## 1. Separate identity from state

**Identity** (does not change in this episode):

| field | example |
| --- | --- |
| scale reference | 一只手可托住的长方匣 |
| form / parts | 铁皮盒身、翻盖、铜扣、边角四枚铆钉 |
| material / finish | 哑光深绿铁皮，掉漆，铜扣发暗 |
| function | 装票据；不是首饰盒 |
| unique marks | 盖面一道斜划痕，右下角缺口 |

**State** (changes with the story):

- closed / open, before/after being forced;
- clean / wet / bloodied / burned;
- contents: empty / letters / a key;
- readable text: a label, a serial number, a note.

Write identity once in `道具 · <name>`; write each state as a separate line with a
shot range.

## 2. Text and contents

Readable text is a production decision, not decoration:

- If the audience must read it, write the **exact** characters and the condition
  that makes them readable (light, distance, angle, focus).
- If it must be illegible, say so; do not let the model invent a blurry paragraph
  that later becomes a plot point.
- A label can be in the prompt language or in-world language; keep it consistent
  with the location's era and the script.

Contents and knowledge are different tracks:

```text
内容物：匣内是一张 1998 年的车票
谁知道：老周知道；阿澈在 S07 打开后才知道
```

Do not show the contents before the shot where the character learns them, and do
not let a character react to contents they have not seen.

## 3. Custody and handoffs

For a prop that changes hands, record a small chain:

| shot | holder | state |
| --- | --- | --- |
| S03 | 老周 | closed, on the counter |
| S07 | 阿澈 | open, ticket visible |
| S11 | 阿澈 | closed, in his jacket |

The chain is what makes "the same object" checkable. If the script does not say who
holds it, ask once or leave the gap explicit; do not invent a handoff.

## 4. Write the anchors

Create `道具 · <name>` (text):

```text
道具：<name>
身份：<scale, form, material, function>
唯一标记：<marks>
LOCK-PROP-<NAME> · 锁面：<prompt-language identity phrase>
文字政策：<exact text + readable condition / deliberately illegible>
内容物：<contents>
谁知道：<who knows, from which shot>
LOCK-PROP-<NAME>-STATE《<state>》· 生效镜头：<range> · 锁面：<state phrase>
```

Example:

```text
道具：铁皮匣
身份：一只手可托住的长方铁皮匣，翻盖，铜扣，四枚铆钉
唯一标记：盖面斜划痕，右下角缺口
LOCK-PROP-TIN · 锁面：dark green tin box, brass clasp, diagonal scratch on the lid,
chipped bottom-right corner
文字政策：盖内贴着 "1998.03.17" 的褪色标签，只有在 S07 打开后的近景可读
内容物：一张 1998 年的车票
谁知道：老周知道；阿澈 S07 打开后才知道
LOCK-PROP-TIN-STATE《打开》· 生效镜头：S07–S09 ·
锁面：lid open, a yellowed ticket visible inside
```

## 5. Build the nodes

| node | content |
| --- | --- |
| `道具 · <name>` | identity + lock + text policy + custody |
| `道具锚点` (image) | the object alone, neutral background, scale readable |
| `细节` (optional) | the unique mark or readable label, close-up |
| `状态 · <state>` | only states the story needs; same identity, changed state |

Rules:

- Neutral background for the plate (`plain grey background, no hands`) so the object
  can be referenced downstream; a scene-lit hero shot is not a plate.
- Keep the same angle and scale across states; a state variant is not a redesign.
- Show a hand or a familiar object for scale when size matters.
- Do not generate a "prop sheet" with six unrelated objects; one sheet per tracked
  prop.

## 6. Wire and run

1. Wire `道具 · <name>` ──`prompt`──▶ each plate/state.
2. If the model accepts references, wire `道具锚点` ──`reference_image`──▶ the state
   plates and the shot images that feature the prop; check
   `canvas_generation_options` first.
3. Copy the exact `锁面` into every shot prompt where the prop is visible; use the
   state lock only within its shot range.
4. Show the plan, then `canvas_preflight({ mode: "selected", nodeIds: [...] })` and
   run after the user confirms. Do not run shots in the same turn unless asked.

## 7. Hand off

- `storyboard-from-script` / `episode-pipeline` place the prop and the lock line
  in the shots.
- `canvas-consistency-review` checks identity, state range and readable text.
- `location-sheet` owns the room; a prop that never leaves the set can stay there.

## References

- `references/prop-states.md` — templates, a worked example and failure cases.
