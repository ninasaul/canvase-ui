# Episode plan — worked example

A 60-second vertical episode with three scenes and 12 shots. The numbers are a
planning example, not a house formula; if the user asks for 8 shots or 90 seconds,
follow the user.

## 1. Brief (text node `EP001 · 设定`)

```text
EP001 / ~60s / 9:16
prompts: English; report: Chinese
style: live-action, overcast daylight, 35mm, muted teal
cast: 阿澈 (27, delivery rider), 林姐 (45, restaurant manager)
ending: 阿澈把离职单压在账单下，转身出门
```

## 2. Shot table (text node `EP001 · 分镜表`)

| shot | scene | action (start → end) | size | camera | light | sec | dialogue |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | 餐厅门口 | 阿澈拎着保温箱站在门口 → 抬眼看向大堂 | 全景 | 固定 | 阴天侧光 | 4 | — |
| S02 | 餐厅门口 | 林姐从柜台后走出 → 把账单推到桌角 | 中景 | 横移跟 | 冷白顶光 | 5 | 林姐："送完就走，别挡道。" |
| S03 | 桌边 | 阿澈低头看账单 → 指尖停在"超时"一栏 | 近景 | 缓推 | 冷白顶光 | 4 | — |
| S04 | 桌边 | 阿澈把保温箱放下 → 拉开拉链 | 中景 | 固定 | 冷白顶光 | 4 | — |
| S05 | 桌边 | 箱里露出一叠配送单 → 林姐眼神停住 | 特写 | 固定 | 冷白顶光 | 3 | — |
| S06 | 桌边 | 林姐伸手要拿 → 阿澈先一步按住单据 | 近景 | 手持轻晃 | 冷白顶光 | 4 | 林姐："你什么意思？" |
| S07 | 后厨门口 | 阿澈把一叠超时单摊在台面 → 同事围过来 | 全景 | 俯拍 | 暖黄工作灯 | 6 | — |
| S08 | 后厨门口 | 镜头扫过单号 → 停在同一个收件人 | 特写 | 横移 | 暖黄工作灯 | 5 | — |
| S09 | 后厨门口 | 阿澈抽出一张离职单 → 放在最上面 | 近景 | 缓推 | 暖黄工作灯 | 4 | 阿澈："这单，我自己送。" |
| S10 | 大堂 | 林姐追出来 → 停在门内 | 中景 | 固定 | 阴天侧光 | 4 | — |
| S11 | 大堂 | 阿澈没有回头 → 把工牌留在门把手上 | 近景 | 跟拍 | 阴天侧光 | 5 | — |
| S12 | 门外 | 工牌轻晃 → 画面停在空街 | 空镜 | 固定 | 阴天侧光 | 4 | — |

Total: 52 seconds of shots; use the remaining 8 seconds for the transition/credit,
or extend S07/S11 if the user wants a full 60. Do not silently change shot durations
after the video prompts are written.

## 3. Identity anchors

```text
角色 · 阿澈 (text)
阿澈：27岁，短黑发，眉骨有一道浅疤，深灰连帽卫衣，黑色外卖保温箱，右手腕黑色皮绳。
LOCK-ACHE-HOODIE《深灰连帽卫衣》· 锁面：dark grey hooded sweatshirt, black cord
LOCK-ACHE-BOX《黑色保温箱》· 锁面：matte black insulated delivery box
```

```text
角色 · 林姐 (text)
林姐：45岁，低盘发，细框眼镜，白衬衫外搭深蓝西装马甲，左手无名指细戒。
LOCK-LIN-VEST《深蓝西装马甲》· 锁面：navy suit vest over a white shirt
```

Every image prompt that shows 阿澈 includes `LOCK-ACHE-HOODIE` + `LOCK-ACHE-BOX`
(the box only when it is in frame); 林姐's shots include `LOCK-LIN-VEST`.

## 4. Node plan and layout

```text
x=0                         x=320        x=620        x=920
EP001 · 设定               S01          S02          S03      y=640
EP001 · 分镜表              S04          S05          S06      y=1400
EP001 · 风格锚点            S07          S08          S09      y=2160
角色 · 阿澈                 S10          S11          S12      y=2920
角色 · 林姐
```

Wire:

- `EP001 · 风格锚点` ──`prompt`──▶ S01…S12
- `角色 · 阿澈` / `角色 · 林姐` are **reference text**; copy their lock surfaces into
  the shot prompts. Do not rely on multiple `prompt` edges for ordering.
- Optional: a character-sheet image ──`reference_image`──▶ shot images, only if the
  model accepts references.
- Each image ──`first_frame`──▶ its `EP001 · Mxx` video node.

## 5. Image prompt example (S04)

```text
A 27-year-old man with short black hair and a shallow scar on his brow, wearing a dark
grey hooded sweatshirt with a black cord, puts a matte black insulated delivery box on
the table and pulls the zipper open; medium shot, eye level, cold white overhead light,
a dim restaurant table with a paper bill; LOCK-ACHE-HOODIE, LOCK-ACHE-BOX; live-action,
overcast daylight, 35mm, muted teal; no text, no watermark, no logo.
```

## 6. Video prompt example (M04)

```text
The man lowers the delivery box onto the table, then pulls the zipper open in one
continuous motion; the camera stays fixed at eye level; the cold overhead light does
not change; end on the open box with the stack of receipts visible. 4 seconds.
```

Motion only: the identity and wardrobe are already in the first frame. Do not paste
the full image prompt into the video prompt.

## 7. Preflight and run

1. `canvas_preflight({ mode: "selected", nodeIds: [S01…S12 ids] })`
2. Show: 12 targets, 52 s, overwrite count, blockers, warnings.
3. Fix blockers; ask for confirmation; run images as one selected batch.
4. After the user approves the stills, preflight and run `M01…M12` separately.

If a single shot is wrong, regenerate only that node. Rebuilding the whole episode
to fix one face is how identity and continuity drift.
