# Lookdev frames — recipes and example

## Test axes

| axis | frame | question it answers |
| --- | --- | --- |
| `character_expression` | one character, chest-up, readable emotion | does the direction still show a face, not just a mood? |
| `core_location` | the episode's main location from its main viewing direction | are entrances, windows and fixed anchors legible? |
| `high_pressure_scene` | the crowded/occluded beat | does the eye find the story action before the set dressing? |
| `material_detail` | close-up of the object/texture the story turns on | is the material believable at the lens we will use? |

Not every project needs all four. Two frames that answer different questions are
more useful than four variations of the same pretty image.

## Prompt recipe

```text
{test subject + frozen action}, {shot size}, {camera height / lens}, {light logic},
{environment and fixed anchors}, {materials}, {STYLE line}; no text, no watermark, no logo.
```

Keep the `STYLE` line byte-identical across the comparison. If one frame is
`35mm` and another is `85mm`, the user is comparing lenses, not direction.

## Worked example

Direction proposal:

```text
视觉方向 (text)
medium: live-action, 35mm, 9:16
palette: muted teal shadows, warm tungsten practicals
light: single hard side key, deep falloff, no fill
material: wet asphalt, brushed steel, dust on glass
lens: 40mm, chest height, shallow DOF
```

Frames:

| node | prompt body (after the shared style line) |
| --- | --- |
| `LOOK · A · character` | a 30-year-old woman in a grey raincoat, chest-up, eyes lowered, one hand on a phone; cold side key from a shop window |
| `LOOK · B · location` | a narrow noodle shop at night, seen from the street through the open door; counter on the right, red plastic stools, steam on the glass |
| `LOOK · C · pressure` | the same shop, six customers, one man standing between the counter and the door; foreground shoulder occludes the left third |

Comparison:

| frame | passes when | fails when |
| --- | --- | --- |
| A | the face still reads at chest-up; the coat material is visible | the key flattens the face or the palette turns grey |
| B | the door/counter/stool anchors are unambiguous | the space could be any shop; the entrance is unclear |
| C | attention goes to the standing man | the eye goes to the steam or the neon first |

Accepted style line:

```text
STYLE-EP001 · live-action, 35mm, 9:16; muted teal shadows, warm tungsten practicals;
single hard side key, deep falloff; wet asphalt, brushed steel; 40mm, shallow DOF.
```

## Anti-patterns

- **Mood words instead of choices.** `电影感 / 高级 / 氛围` cannot be checked or
  reproduced. Translate them into palette, light, material and lens.
- **Varying two axes at once.** If one frame changes both light and lens, a failed
  frame does not tell you which choice failed.
- **A gallery instead of a test.** Ten frames is a moodboard; 2–4 frames with a test
  question is a decision.
- **Choosing by taste alone.** Ask what each frame proves and what would falsify it.
- **Replacing an accepted anchor.** Other prompts already depend on it; revise it
  explicitly and list the downstream prompts that must be updated.
- **Copying a named film.** Describe what the camera sees; do not ask the model to
  imitate a director or a copyrighted frame.

## Downstream checklist

1. `视觉方向` has `状态：accepted` and the chosen axes.
2. `风格锚点` contains one prompt-ready `STYLE-...` line.
3. Character/location/shot prompts copy the line verbatim.
4. Accepted frames are labeled; rejected frames are labeled `未选` and retained.
5. If a reference-image model is used, the accepted frame is wired with
   `reference_image`; otherwise the style line is sufficient.
