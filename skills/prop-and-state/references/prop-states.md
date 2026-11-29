# Prop states — templates and failure cases

## Identity template

```text
scale: ...
form / parts: ...
material / finish: ...
function: ...
unique marks: ...
LOCK-PROP-<NAME> · 锁面: ...
```

If a field does not matter to the story, omit it; a prop sheet is not a product
listing. Function matters because it decides what the object can do in a scene
(a ticket box is not a jewelry box).

## State template

```text
LOCK-PROP-<NAME>-STATE《<state>》· 生效镜头：S03–S05 ·
锁面: ...
cause: ...
contents: ...
```

Rules:

- The range starts at the shot where the state becomes visible, not one shot later.
- A state change needs a visible or scripted cause. Do not invent a crack to explain
  a bad generation.
- The state lock changes only the declared bits: open/closed, wet/dry, clean/broken.
  Color, material and unique marks stay identical.
- A prop that is reset (closed again, cleaned) gets a new range; do not leave the
  old state active for the rest of the episode.

## Text policy

| case | write |
| --- | --- |
| must be read | exact characters + light/angle/focus condition; keep them in the shot prompt |
| must be illegible | `text illegible at this distance`; do not describe contents |
| in-world language | choose once; keep labels consistent with era and location |
| document prop | decide whether the audience reads the whole page or only a line |

A model that invents `合同编号 8848` in S02 can create a contradiction with S07's
`编号 1024`. If the number matters, put it in the anchor and every prompt.

## Contents vs knowledge

```text
内容物：一张 1998 年的车票
谁知道：老周知道；阿澈在 S07 打开后才知道
```

The prop may contain the ticket from S01, but the audience must not see it before
S07 unless the script deliberately reveals it earlier. A shot that shows the open
box in S02 has leaked a later reveal even if the character says nothing.

## Custody example

| shot | holder | state | visible |
| --- | --- | --- | --- |
| S03 | 老周 | closed, on the counter | lid, clasp, scratch |
| S07 | 阿澈 | open | ticket, label |
| S09 | 阿澈 | closed, in jacket | corner visible at pocket |
| S11 | 阿澈 | closed, on the table | lid, scratch |

The chain is checked against the shot prompts; a prop that teleports between
holders without a handoff is a continuity finding.

## Plate prompt recipe

```text
{prop identity + unique marks}, isolated on a plain grey surface, {angle},
{scale reference: a hand / ruler / familiar object}, {material and wear},
{STYLE line}; no text unless the text policy requires it; no watermark, no logo.
```

- Plate: object only, neutral light, no scene, no hands unless needed for scale.
- Detail: the unique mark or readable label, close-up, shallow depth of field.
- State: same angle/scale as the plate; change only the state.

## Failure cases

- **A noun list.** "old box, key, photo" is not a tracked prop; decide which one the
  story handles and sheet only that.
- **State as redesign.** The open state changes the material or the color → the
  audience sees a different object.
- **Invented readable text.** A blurry label becomes a plot point in the next shot.
- **Leaked contents.** The open box appears before the reveal.
- **Missing handoff.** The prop moves from the counter to a pocket with no shot that
  shows the transfer.
- **Scale ambiguity.** The plate has no hand/ruler reference; the prop reads as
  either a matchbox or a suitcase.
- **Multi-object sheet.** Six props on one plate; none can be referenced cleanly.

## Review checklist

1. One `道具 · <name>` anchor per tracked prop; no duplicates.
2. Identity and state are separate; state has a range and a cause.
3. Text policy is explicit and repeated where the text is visible.
4. Contents and knowledge are separate; no early reveal.
5. Custody chain exists and matches the shots.
6. Plate/state prompts share the identity lock and the accepted style line.
