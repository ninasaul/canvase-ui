import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();
const SKILLS_DIR = path.join(ROOT, "skills");
const CASES_FILE = path.join(ROOT, "evaluations/skills-routing/cases.json");

type RoutingCase = {
  id: string;
  prompt: string;
  expected: string | null;
  accept?: string[];
  note?: string;
};

function skillIds(): string[] {
  return readdirSync(SKILLS_DIR)
    .filter((entry) => statSync(path.join(SKILLS_DIR, entry)).isDirectory())
    .map((entry) => {
      const raw = readFileSync(path.join(SKILLS_DIR, entry, "SKILL.md"), "utf8");
      const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
      const name = match?.[1]
        .split(/\r?\n/)
        .map((line) => /^name\s*:\s*(.+)$/.exec(line))
        .find(Boolean)?.[1]
        ?.trim();
      return name ?? entry;
    });
}

test("routing fixtures cover every skill and stay internally valid", () => {
  const ids = new Set(skillIds());
  const parsed = JSON.parse(readFileSync(CASES_FILE, "utf8")) as {
    version: number;
    cases: RoutingCase[];
  };
  assert.equal(parsed.version, 1);
  assert.ok(parsed.cases.length >= 20);

  const prompts = new Set<string>();
  const coverage = new Map<string, number>();
  let none = 0;

  for (const item of parsed.cases) {
    assert.match(item.id, /^[a-z]+-[0-9]{2}$/, `bad case id: ${item.id}`);
    assert.ok(item.prompt.trim().length > 0, `${item.id}: empty prompt`);
    assert.ok(item.note && item.note.trim().length > 0, `${item.id}: note`);
    assert.ok(!prompts.has(item.prompt), `${item.id}: duplicate prompt`);
    prompts.add(item.prompt);

    for (const target of [item.expected, ...(item.accept ?? [])]) {
      assert.ok(
        target === null || ids.has(target),
        `${item.id}: unknown skill ${target}`,
      );
    }
    if (item.expected === null) {
      none += 1;
    } else {
      coverage.set(item.expected, (coverage.get(item.expected) ?? 0) + 1);
    }
  }

  for (const id of ids) {
    assert.ok(
      (coverage.get(id) ?? 0) >= 2,
      `${id}: needs at least two routing cases`,
    );
  }
  assert.ok(none >= 2, "need at least two no-skill cases");
});
