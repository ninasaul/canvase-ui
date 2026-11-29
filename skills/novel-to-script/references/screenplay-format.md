# Screenplay format on the canvas

The script lives in one `剧本 · EP00x` text node. Keep the format plain enough that
a human can read it and `episode-pipeline` can quote it; no JSON, no schema.

## Scene

```text
EP001-SC001 内景 面馆 夜

雨水顺着门帘滴在水泥地上。阿澈拎着保温箱站在门口，没有进去。

林姐：送完就走，别挡道。

阿澈把箱子放在柜台边，拉开拉链。
```

Rules:

- Scene heading: `EPxxx-SCxxx 内/外景 地点 时间`; one scene per heading.
- Action: present tense, visible or audible behavior. No thoughts, no backstory.
- Dialogue: `角色：台词`. A parenthetical beat may sit before the line:
  `林姐（压低声音）：……`; use it sparingly.
- `[VO]` — voice over, not in the scene; `[OS]` — speaker off-screen but in the
  scene. Put the tag at the start of the line: `[OS] 林姐：……`.
- Transitions: only when they carry meaning (`切至`, `叠化`); a blank line is enough
  between scenes.
- Keep camera directions out. If a storytelling fact depends on framing, write the
  visible behavior and hand the shot to `storyboard-from-script`.

## Example with voice-over

```text
EP001-SC003 内景 面馆 后厨 夜

阿澈把一叠配送单摊在台面上。老周的手停在半空。

[VO] 阿澈：我妈住院那天，也是这个点。

老周：你查我？

阿澈没有抬头，把最上面一张推过去。单号旁边，同一个收件人出现七次。
```

The VO is a deliberate choice; do not use it to explain what the picture already
shows.

## Length

There is no fixed formula. Use the user's target:

- ~90 seconds: roughly 3–5 short scenes / 6–12 beats.
- ~3 minutes: roughly 5–8 scenes; add a midpoint turn, not more banter.
- If the target is tight, cut a beat. Do not compress five turns into one scene.

Estimate by reading aloud: Chinese dialogue is roughly 3–4 characters per second;
action paragraphs read faster. If the draft is over, cut lines before cutting the
turn.

## Common failures

- **Novel prose.** `他心里翻涌着十年来的委屈` is unfilmable; show the hand, the
  silence, the object.
- **Camera directions.** `镜头推近他的眼睛` belongs to the storyboard; write what
  the audience sees.
- **Explained emotion.** `他愤怒地说` tells the actor nothing; write the line and
  the action.
- **On-the-nose dialogue.** Characters explain the theme. Let them pursue an
  objective and lie/bargain/deflect.
- **Summary scenes.** A scene that only reports an off-screen event; put the event
  on screen or cut it.
- **Chapter dump.** Adapting every source beat into one episode; choose the turn.
- **Template phrases.** `眼中闪过…`, `嘴角勾起…`, `空气仿佛凝固` — replace with
  specific behavior from this character.
- **Unmarked additions.** A new character or twist must be reported and approved;
  do not smuggle it into the script as if it were source.

## Handoff

When the episode is accepted:

1. `episode-pipeline` reads `剧本 · EP001`, builds the shot table, continuity
   locks and nodes.
2. `storyboard-from-script` may be used if the user only wants shots.
3. `canvas-consistency-review` checks the built graph, not the script.

Do not build media in this skill; the script is the handoff.
