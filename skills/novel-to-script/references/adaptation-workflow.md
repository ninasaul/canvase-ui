# Adaptation workflow — templates and a worked example

## Source index

```text
原著 · 晚班
来源：用户提供的 12 章中篇《晚班》（已确认有权改编）
形态：完整中篇
结构：12 章，约 4.8 万字
已读范围：第 1–3 章
进度：第 3 章 / 12 章；下一批请提供第 4–6 章
```

Update `已读范围` and `进度` after every batch. If the user stops providing chunks,
the index must not imply the rest was read.

## Adaptation contract

```text
改编契约
必保事实
- [源] 阿澈是夜班外卖员，欠着母亲的医药费（第 1 章）。
- [源] 面馆老板老周扣着他的工资，因为一张 1998 年的旧车票（第 2 章）。
可改范围
- [选] 是否保留原著的双线旧案，还是压成单线。
- [推] 第 3 章的邻居可以合并进老周的家庭线，减少新人物。
人物与动机
- 阿澈：要回工资，给母亲交住院费；怕被看出他早已辞职。（第 1–2 章）
- 老周：守住面馆和旧案秘密；怕阿澈把车票交出去。（第 2–3 章）
改编风险
- [推] 旧案在第 9 章才解释，前 4 集不能提前泄底。
- [源] 第 5 章有一场长时间独白，直接拍会拖；需要改成动作。
```

## Strategy table

| strategy | 每集回报 | 终局变化 | 消耗原著 | 风险 |
| --- | --- | --- | --- | --- |
| 单线讨薪 | 一个新证据/新阻力 | 阿澈拿到车票，选择公开 | 第 1–6 章压成 8 集 | 中段重复 |
| 双线旧案 | 现在线与 1998 线交替 | 两代人的选择互为镜像 | 第 1–12 章 | 连续性要求高 |
| 面馆群像 | 每集一个食客故事 | 面馆成为证据中转站 | 第 2–10 章 | 主角可能被稀释 |

Do not recommend one before the creator states the audience promise and the ending
they want. Mark the chosen strategy `状态：accepted`.

## Episode map

| EP | 入口状态 | 本集压力 | 转折/代价 | 出口钩子 | 原著 |
| --- | --- | --- | --- | --- | --- |
| EP001 | 阿澈被拖欠工资 | 老周当众赶他走 | 他亮出后厨知道的事，失去工作 | 老周把车票锁进柜台 | 第 1–2 章 |
| EP002 | 失业，母亲催费 | 旧同事来讨说法 | 他替同事顶下偷单 | 监控里出现 1998 年的车票 | 第 3–4 章 |

## Beat sheet

```text
EP001 · Beat
B01 阿澈要回工资 / 老周用"超时"扣钱 / 阿澈改走后厨 / 观众发现他熟悉后厨 / 他站在后厨门口
B02 他拿出配送单对账 / 老周叫保安 / 他按下手机录音 / 老周先软下来 / 录音被老周看到
B03 老周把车票锁进柜台 / 阿澈看见票角 / 他假装没看见 / 观众知道车票存在 / 他走出门
```

Each row must be a change, not a synopsis. If a beat has no obstacle, it is probably
a transition; cut it or merge it.

## Worked example

Source: a 12-chapter novella about a night-shift delivery rider, a noodle-shop owner,
and a 1998 train ticket. The user wants 8 episodes of ~90 seconds.

1. Read chapters 1–3, write the index with `已读 1–3`.
2. Contract: keep the debt, the ticket, the mother's hospital thread; merge two
   neighbours; do not reveal the ticket's meaning before episode 4.
3. Offer single-line vs dual-line strategies. User picks single-line.
4. Map 8 episodes from chapters 1–6, then request chapters 7–9 for the back half.
5. Write `EP001 · Beat` (3 beats) and `剧本 · EP001` (~4 scenes, ~90 seconds).
6. Hand off to `episode-pipeline`; do not build shots in this skill.

## Failure cases

- **Chapter = episode.** 12 chapters do not become 12 episodes; episodes are built
  from turns, not source divisions.
- **Summary instead of adaptation.** A scene that reports what happened is not a
  scene; put the character in the moment with an obstacle and a cost.
- **Unread chapters.** Do not write episode 5 from a synopsis when only chapters
  1–3 were provided.
- **Invented facts.** A new sibling, a new crime or a changed ending must be an
  explicit creator decision, not an inference presented as source.
- **Copying the novel.** Long verbatim passages are a rights problem and bad
  screenplay prose; use short evidence quotes only.
- **All scripts at once.** Map the season, then write one episode; writing eight
  scripts before the first is accepted multiplies rewrites.

## Long-source protocol

```text
1. Ask for 1–3 chapters (roughly 3–5k characters).
2. Extract facts and update the index.
3. Write only the current episode's beat/script if the creator asked for it.
4. Record progress and stop.
5. Ask for the next chunk; never fill gaps from memory.
```

This is slower than a one-shot summary, but it keeps every line traceable and lets
the creator correct the adaptation before it reaches production.
