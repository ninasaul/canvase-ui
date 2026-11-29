---
name: look-development
description: Lock a visual direction on the canvas with a small set of comparable lookdev frames — observable style axes, representative test frames, and one accepted style anchor that downstream character, location and shot prompts reuse. Use for 定画风 / Look Development / 视觉方向 / 风格帧 / 风格测试. Prefer character-sheet for one character sheet and storyboard-from-script for shots.
description_zh: 视觉方向与 Look Development：可比较的风格帧、选择与接受，产出下游共用的风格锚点
tags: canvas, look-development, style, visual-direction, image, workflow
---

# Look development

Use this skill when the user wants to decide **how the piece should look** before
making character sheets, locations or shots: "先定一下画风", "做 Look Development",
"给我几个风格方向对比". The deliverable is a small set of comparable image nodes,
one accepted direction, and a `风格锚点` text node the rest of the episode can reuse.

This skill chooses a direction; it does not build a storyboard or a full character
sheet. If the user already has an accepted style anchor, reuse it and stop.

## 0. Read the canvas first

1. `canvas_get` — version, existing nodes, and any `风格锚点` / `视觉方向` text.
2. If an accepted style anchor already exists, show it and ask whether to reuse or
   revise it. Do not silently replace a direction other work already depends on.
3. `canvas_search_nodes` with `LOOK` / `风格` if the canvas is large.

## 1. Write the direction as observable choices

Create `视觉方向` (text node). Adjectives alone are not a direction; write what a
camera can see:

| axis | write this | not this |
| --- | --- | --- |
| medium / format | `live-action, 35mm, 9:16` | `cinematic` |
| palette | `muted teal shadows, warm tungsten practicals` | `moody` |
| light logic | `single hard side key, deep falloff, no fill` | `dramatic lighting` |
| material / texture | `wet asphalt, brushed steel, dust on glass` | `realistic` |
| lens / depth | `40mm, chest-height, shallow DOF` | `film look` |
| edge / motion | `static frames for stills; slow push for video` | `dynamic` |

Keep 5–6 lines. The direction must be expressible in a prompt without naming a
director or a copyrighted film.

## 2. Pick the test axes

Do not generate a gallery. Pick 2–4 frames that would expose a wrong direction:

- `character_expression` — one existing character in a readable emotional beat.
- `core_location` — the location the episode returns to most.
- `high_pressure_scene` — the moment with the most people, props and occlusion.
- `material_detail` — only when the story hinges on a texture or object.

For each frame, write the **test question** it answers, e.g. "does the night exterior
still read when the key is only a phone screen?".

## 3. Build the lookdev nodes

For each test axis create one image node:

| node label | content |
| --- | --- |
| `LOOK · A · character` | one character, neutral pose, direction + style line |
| `LOOK · B · location` | the core location from the script's main viewing direction |
| `LOOK · C · pressure` | the crowded/occluded beat, same direction |

Rules:

- All frames share the **same style line**; vary only the test axis.
- Use a real character/location when one exists; otherwise use a synthetic stand-in
  and say so. Do not invent story facts just to fill a frame.
- Call `canvas_generation_options` before setting `size` / `ratio`; keep one ratio
  across the comparison so the user compares direction, not crop.
- No text overlays, logos or watermarks. On-screen text is a separate decision.

## 4. Compare and accept

Show a table before spending more:

| frame | test question | what would prove it wrong |
| --- | --- | --- |
| A | identity readable in an emotional close-up? | face reads as a different person |
| B | geography readable from the main view? | entrance/window positions are ambiguous |
| C | attention center survives occlusion? | the eye lands on set dressing, not the beat |

Then ask the user to pick one direction or mix specific axes. Only after they accept:

1. Update `视觉方向` with `状态：accepted` and the chosen axes.
2. Write `风格锚点` (text) with the exact prompt-ready style line:

```text
STYLE-EP001 · live-action, 35mm, 9:16; muted teal shadows, warm tungsten practicals;
single hard side key, deep falloff; wet asphalt, brushed steel; 40mm, shallow DOF.
```

3. Keep the rejected frames as separate nodes labeled `LOOK · 未选`; do not delete
   them unless the user asks. They document why the direction was chosen.

## 5. Hand off

- `character-sheet` copies the style line into identity prompts.
- `location-sheet` copies it into location prompts and view variants.
- `storyboard-from-script` / `episode-pipeline` use `风格锚点` for every shot.
- If a downstream model accepts reference images, wire the accepted lookdev frame
  with `reference_image`; otherwise the style line is the source of truth.

## 6. Confirm before spending

Show the frame plan (count, axes, ratio, blockers) and ask first. Use
`canvas_preflight({ mode: "selected", nodeIds: [...] })` before `canvas_run`.
Run only the lookdev images; do not start character sheets or videos in the same
turn unless the user asked.

## References

- `references/lookdev-frames.md` — test-axis recipes, a worked example and anti-patterns.
