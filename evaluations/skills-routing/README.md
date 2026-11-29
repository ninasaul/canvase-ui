# Canvas skill routing evaluation

The canvas agent sees only each skill's `name` + `description` before deciding
whether to load it. With six skills and overlapping vocabulary (分镜 / 视频 /
一致性), a description change can silently steal another skill's requests. This
fixture measures that decision instead of guessing.

## What it checks

- 36 fixed requests: 3–4 per skill, 3 no-skill canvas reads/edits, and 3 deliberately
  ambiguous requests with an accepted alternative.
- The model must return one skill id or `null`; the expected id or an explicit
  `accept` alternate counts as a pass.
- `null` means "no reusable workflow needed" — a simple read/edit must not load a
  skill just because the canvas is about short drama.

## Run

```bash
# Fixture sanity only; no network.
pnpm eval:skills-routing -- --dry-run

# Real run against an OpenAI-compatible chat endpoint.
ROUTING_EVAL_BASE_URL=https://api.openai.com/v1 \
ROUTING_EVAL_API_KEY=... \
ROUTING_EVAL_MODEL=gpt-4.1-mini \
pnpm eval:skills-routing -- --out /tmp/skills-routing.json
```

Options: `--concurrency 3`, `--out <file>`. The report contains overall accuracy,
per-skill accuracy, every failure with the model's reason, and the model/host (never
the key).

Record the result in the PR when changing a skill description. Do not edit the
fixture to make one model green: the cases are a development set, and a description
tuned against them needs a fresh holdout before the next claim.

## Limits

- This is a **proxy**: it sends the same catalog shape (id + description) and a
  "choose at most one" instruction, but it is not the app's full canvas system
  prompt.
- 36 cases are a smoke baseline, not a statistical benchmark. Run it when
  descriptions or skill count change; keep the holdout unseen.
- A pass does not prove the loaded skill is good; it only proves routing is
  plausible. Content quality still needs the human review workflow.
