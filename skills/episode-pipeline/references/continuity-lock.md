# Continuity lock on the canvas

Cross-shot consistency is made of **checkable text**, not of memory. The canvas has
no separate "asset document", so the lock lives in a text node and is copied into the
prompts that need it.

## Identity paragraph

One paragraph per character, written once and reused verbatim:

```
{name}：{age}，{hair}，{face detail}，{skin tone}，{top}，{bottom}，{shoes}，
{signature detail: scar / tattoo / accessory}
```

Rules:

- 6–9 concrete visual attributes; no personality words. `温柔` ✗ → `眼角下垂，浅笑` ✓.
- The signature detail is mandatory — it keeps the character recognizable when the
  framing changes.
- Style words go in a separate style line, never in the identity paragraph.

Put it in a text node named `角色 · <name>`. Do not create two identity nodes for the
same character; if one exists, update its text instead.

## Lock line

Not every identity attribute needs to be repeated in every prompt. Promote the ones
that a cut can break into a lock line:

```
LOCK-<NAME>-<ITEM>《中文名》· 锁面：<prompt-language phrase>
```

Example:

```
LOCK-ACHE-JACKET《黑色短皮夹克》· 锁面：black cropped leather jacket, silver zipper
LOCK-LIN-VEST《深蓝西装马甲》· 锁面：navy suit vest over a white shirt
LOCK-ACHE-BOX《黑色保温箱》· 锁面：matte black insulated delivery box
```

The `锁面` is copied **verbatim** into every image prompt where the item is visible.
If a prompt says `a dark jacket` while the lock says `black cropped leather jacket,
silver zipper`, that is a review finding, not a variant.

## State variants

An injury, wet hair, a torn sleeve or a changed prop is a state, not a new identity.
Add a separate line used only from the shot where the change is visible:

```
LOCK-ACHE-HAND-STATE《右手擦伤》· 生效镜头：S09–S12 ·
锁面：a fresh scrape across the back of his right hand
```

Rules:

- A state line names its shot range. Before that range, using the state is a continuity
  error; after the range, omitting it is one.
- Remove or archive a state line when the episode moves past it; do not leave a healed
  wound in the prompt for the rest of the series.
- A state change must be caused by something the audience sees (or that the script
  establishes); do not invent an injury to explain a bad generation.

## Where the lock goes

| layer | carries |
| --- | --- |
| `角色 · <name>` text node | identity paragraph + lock lines + state lines |
| image prompt | frozen frame + identity core + `锁面` of visible items + style line |
| video prompt | start → end motion; the first frame already carries identity |
| reference image | optional `reference_image` edge; check the model accepts it |

Do not rely on multiple `prompt` edges for ordering. If a generation model concatenates
text edges in an order you cannot observe, copy the required phrase into the prompt.

## Reference images

- Prefer a character-sheet anchor (`character-sheet` skill) as the reference image.
- Wire `reference_image` only when `canvas_generation_options` shows the model accepts
  reference images; otherwise the lock phrase is the only source of truth.
- A reference image controls appearance, not state: a clean anchor cannot make the
  character wet or injured. Add the state line for that.
- Never use an unverified external URL as a reference. If the user supplies one, ask
  them to upload it to the canvas first.

## Drift checklist (before running)

For each character in the episode:

1. Is there exactly one `角色 · <name>` node?
2. Does every shot prompt that shows them contain the same identity phrase?
3. Does every visible locked item have its exact `锁面` in the prompt?
4. Is each state line scoped to the shots where it is visible?
5. Are reference edges pointing at the intended anchor, not a previous variant?
6. Is the style line identical across the episode?

Any "no" is a fix before spending credits. Hand the review to
`canvas-consistency-review` if you need an independent check.
