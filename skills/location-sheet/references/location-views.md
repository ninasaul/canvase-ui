# Location views — recipes and example

## View recipe

A view is defined by three things:

1. **from where** — the camera position in the room;
2. **toward where** — the zone/anchors it faces;
3. **what must be visible** — the anchors that prove this is the same place.

Put them in the node label or the first sentence of the prompt:

```text
VIEW · 从客座看向柜台：glass counter along the right wall, red stools in front,
back-kitchen door behind the counter, round clock above it, rain curtain at the
street door on the far left.
```

If the prompt says only "a noodle shop interior", the model is free to invent a
different shop each time.

## Prompt recipe

```text
{view from → toward}, {space and fixed anchors}, {materials and scale},
{light logic and time/weather}, {STYLE line}; no text, no watermark, no logo.
```

Keep the anchor phrase byte-identical across views. The camera may move; the room
may not.

## Worked example

Anchor text:

```text
地点：老周面馆（内）
LOCK-LOC-NOODLE · 锁面：red plastic stools, glass counter on the right,
round wall clock above the counter, rain curtain at the street door
```

Views:

| node | from → toward | must show |
| --- | --- | --- |
| `地点锚点` | street, through the open door | door + rain curtain + counter on the right |
| `VIEW · 门内` | inside, facing the street | rain curtain, red stools, counter edge |
| `VIEW · 柜台` | guest side, facing the counter | glass counter, clock, back-kitchen door |
| `VIEW · 客座` | counter side, facing the tables | four tables along the left wall, no back window |
| `VIEW · 夜雨` | same as anchor | same geography, heavier rain, wet floor |

Error examples:

- `VIEW · 柜台` moves the clock to the left wall → the room has two identities;
  revise the prompt, not the anchor.
- `VIEW · 客座` adds a back window that no other view has → remove it; a later
  escape route would now be lying.
- `VIEW · 夜雨` changes the counter from glass to wood → state variant drifted into
  a rebuild.

## Common errors

- **Bare screen direction.** "左侧大窗" means nothing without "from where". Use a
  view or the room's own compass.
- **Atmosphere as geography.** "压迫的走廊" does not say where the doors are.
- **Too many views.** Two or three views that cover the action are enough; a
  360-degree set is production work the user did not ask for.
- **A technical floor plan.** Only on request; a measured top-down plan is a
  different deliverable and image models often fake the measurements.
- **One view per shot.** The sheet is reusable; shots should reuse the sheet's
  anchors and lock surface, not generate a fresh location each time.

## Continuity checklist

1. One `地点 · <name>` per place; no duplicate anchors.
2. Every view names from/to and repeats the fixed anchors.
3. Entrances/exits match the script; no invented doors/windows.
4. State variants keep geography and change only the declared state.
5. `LOCK-LOC` surface is copied into the shot prompts that show the place.
6. The style line matches the accepted `风格锚点`.
