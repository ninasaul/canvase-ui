---
name: novel-to-script
description: Turn a user-supplied novel, serialized web fiction or synopsis into a short-drama episode plan and a shootable script on the canvas — source facts, adaptation choices, episode map, beat sheet, then 剧本 text nodes. Use for 小说改短剧 / 网文改剧本 / 小说转剧本 / 长篇改编 / 从小说写第一集. Works on pasted text, not files; does not build images, storyboards or videos.
description_zh: 小说转短剧剧本：原著事实与改编取舍、分集地图、单集 beat 与可拍剧本（只写文本节点）
tags: canvas, novel, adaptation, script, short-drama, text, workflow
---

# Novel to script

Use this skill when the user has a novel, serialized web fiction, novella or long
synopsis and wants a short-drama **script**: "把这篇小说改成短剧", "这本网文怎么分集，
先写第一集", "从小说提取人物和主线写剧本". The deliverable is text on the canvas:
source facts, an adaptation contract, an episode map, a beat sheet and a `剧本`
text node.

This skill stops at the script. It does not create images, storyboards or videos;
hand the finished episode to `episode-pipeline` for that. It is not a review;
`canvas-consistency-review` checks the built graph, not the prose.

## 0. Hard boundaries

- Work only on text the user supplies or confirms they have the right to adapt. Do
  not fetch a novel, reconstruct it from memory, or invent chapter contents.
- Do not copy long passages into the canvas. Store short evidence quotes (a line or
  a fact), not the source text wholesale.
- The creator owns the adaptation. Propose options; do not silently change the
  protagonist, the ending promise, or a fact the source treats as fixed.
- The canvas has no filesystem or chapter indexer. If the source is long, process it
  in user-supplied chunks; never claim to have read chapters that were not pasted.
- Do not write camera directions or shot lists here. Structure belongs to
  `storyboard-from-script` / `episode-pipeline`.

## 1. Read the canvas first

1. `canvas_get` — version, existing `原著 ·` / `改编契约` / `分集地图` / `剧本 ·` nodes.
2. `canvas_search_nodes` with the novel title or `EP001` if the canvas is large.
3. Reuse an existing adaptation contract or script instead of creating a second one.
4. Do not overwrite a script the creator has already accepted; propose a revision.

## 2. Intake the source

Create `原著 · <title>` (text) and record:

```text
来源：<title / author / user-supplied or authorized>
形态：完整长篇 / 连载 / 中篇 / 梗概
结构：<chapters or parts, as the user states them>
已读范围：<chapter N–M>（未提供的章节标为未读）
```

If the source is longer than one comfortable batch:

1. Ask for the **first chunk** (1–3 chapters, or roughly 3–5k Chinese characters).
2. Work chapter by chapter; update `已读范围` after each batch.
3. Stop and ask for the next chunk. Never infer unseen chapters from a synopsis.
4. Keep a `进度` line in `原著 · <title>` so a later turn can resume.

If the user gives only a synopsis, say so in `形态` and do not pretend to have
chapter-level evidence.

## 3. Extract facts, not a summary

Create `改编契约` (text) with four separate sections:

| section | content |
| --- | --- |
| 必保事实 | events, relationships, rules and ending promises that must survive |
| 可改范围 | where the adaptation may merge, cut, reorder or invent |
| 人物与动机 | who wants what, what they fear, what they hide; source evidence |
| 改编风险 | length, censorship/rights, weak middle, a reveal that arrives too early |

Mark every line as one of:

- `[源]` — stated in the supplied text, with a chapter/scene reference;
- `[推]` — your inference, with the evidence and uncertainty;
- `[选]` — a creator decision still open.

Do not launder `[推]` or `[选]` into `[源]`. The contract is what downstream episodes
are allowed to rely on.

## 4. Propose episode strategies

Chapters are not episodes. Propose 3–5 ways to serialize, and ask the creator to
choose or mix:

| strategy | hook | engine | cost/risk |
| --- | --- | --- | --- |
| A. 单线逆袭 | 第一场就亮底牌 | 每集一个新对手 | 中段容易重复 |
| B. 双线揭示 | 现在线 + 旧案线 | 每集交换一条信息 | 需要更强的连续性 |

For each: what the audience gets every episode, what changes at the end, and what
source material it spends. Do not pick for the creator. Write the accepted choice to
`分集地图` with `状态：accepted`.

## 5. Build the episode map

For the chosen strategy, write `分集地图` (text). One row per episode:

| EP | 入口状态 | 本集压力 | 转折/代价 | 出口钩子 | 消耗的原著 |
| --- | --- | --- | --- | --- | --- |
| EP001 | 他刚被辞退 | 前东家堵门 | 他亮出账本，失去退路 | 账本最后一页被撕走 | 第 1–3 章 |

Rules:

- Each episode changes at least one of: knowledge, power, relationship or cost.
- Do not write all scripts at once. Map the season, then write one episode.
- Keep a continuity column for who knows what, who holds which prop, and where the
  story is physically located.

## 6. Beat sheet for the episode

Create `EP001 · Beat` (text) before prose. A beat is a change, not a summary:

| beat | goal | obstacle | turn | reveal/cost | exit |
| --- | --- | --- | --- | --- | --- |
| B01 | 要回工资 | 保安拦门 | 他改走后厨 | 观众知道他熟悉后厨 | 他站在后厨门口 |

Check:

- The protagonist wants something in every scene and acts on it.
- The opposition has a reason, not just obstruction.
- Information is revealed when the audience or character can earn it, not dumped.
- Every setup has a later payoff; every payoff has an earlier setup.
- The episode ends on a changed state, not a summary.

## 7. Write the script

Create `剧本 · EP001` (text). Format (see `references/screenplay-format.md`):

```text
EP001-SC001 内景 面馆 夜

雨水顺着门帘滴在水泥地上。阿澈拎着保温箱站在门口，没有进去。

林姐：送完就走，别挡道。

阿澈把箱子放在柜台边，拉开拉链。
```

Rules:

- Scene heading `EPxxx-SCxxx 内/外景 地点 时间`; action in present tense, visible
  and playable; dialogue `角色：台词`; `[VO]` / `[OS]` when the voice is not
  in-frame.
- Write only what the camera can see or hear. No inner monologue, no camera moves,
  no "we see".
- Keep the creator's voice. Avoid template phrases (`眼中闪过一丝…`,
  `嘴角勾起一抹…`) and explained emotions; translate them into behavior.
- Do not add named characters, crimes, twists or endings absent from the source
  unless the creator explicitly approves; mark the addition in the report.
- Target the user's episode length. Do not pad to a fixed scene count; if the target
  is tight, cut a beat rather than rush the turn.

## 8. Self-check before handoff

This is a self-check, not an independent review. Record it in the report:

1. Every scene changes knowledge, power, relationship or cost.
2. The protagonist drives at least one turn; the opposition has agency.
3. Setup/payoff pair for the episode's main reveal.
4. Names, relationships, props and locations match `改编契约`.
5. No long verbatim source passages; no facts marked `[推]` presented as `[源]`.
6. The episode ends on a state the next episode can start from.
7. If the script is a big departure from the source, the report lists every change.

## 9. Hand off

- `episode-pipeline` — build the episode nodes from `剧本 · EP001`; it owns the
  shot table, continuity locks and the run.
- `look-development` — choose the visual direction before asset sheets if absent.
- `location-sheet` / `prop-and-state` — only if the episode needs reusable rooms or
  tracked objects.
- `canvas-consistency-review` — independent check after the graph exists.

## References

- `references/adaptation-workflow.md` — source index, contract, episode map and beat
  templates with a worked novella example.
- `references/screenplay-format.md` — the minimal script format and common failures.
