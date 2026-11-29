import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const SKILLS_DIR = path.join(process.cwd(), "skills");
const SKILL_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const LINK_RE = /\[[^\]]+\]\(([^)]+)\)/g;

function frontmatter(raw: string): Record<string, string> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!match) {
    return {};
  }
  const data: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    const entry = /^([A-Za-z0-9_-]+)\s*:\s*(.+)$/.exec(line);
    if (entry) {
      data[entry[1]!] = entry[2]!.trim();
    }
  }
  return data;
}

test("every skill folder is a valid, self-contained instruction pack", () => {
  const dirs = readdirSync(SKILLS_DIR).filter((entry) =>
    statSync(path.join(SKILLS_DIR, entry)).isDirectory(),
  );
  assert.ok(dirs.length >= 6);

  for (const dir of dirs) {
    assert.match(dir, SKILL_ID_RE, `invalid skill folder: ${dir}`);
    const file = path.join(SKILLS_DIR, dir, "SKILL.md");
    const raw = readFileSync(file, "utf8");
    const meta = frontmatter(raw);

    assert.equal(meta.name, dir, `${dir}: frontmatter name must match folder`);
    assert.ok(meta.description && meta.description.length <= 1024, `${dir}: description`);
    assert.ok(meta.description_zh, `${dir}: description_zh`);
    assert.ok(meta.tags, `${dir}: tags`);

    for (const match of raw.matchAll(LINK_RE)) {
      const target = match[1]!.split("#")[0]!;
      if (!target || /^(https?:|mailto:)/.test(target)) {
        continue;
      }
      const resolved = path.resolve(path.dirname(file), target);
      const relative = path.relative(path.join(SKILLS_DIR, dir), resolved);
      assert.ok(
        relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative),
        `${dir}: link escapes the skill folder: ${target}`,
      );
      assert.ok(statSync(resolved).isFile(), `${dir}: missing linked file: ${target}`);
    }

    for (const resource of resourceFiles(path.join(SKILLS_DIR, dir))) {
      assert.ok(
        raw.includes(resource),
        `${dir}: resource is not linked from SKILL.md: ${resource}`,
      );
    }
  }
});

function resourceFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(absolute);
      } else if (entry.isFile()) {
        out.push(path.relative(dir, absolute));
      }
    }
  };
  for (const folder of ["references", "assets"]) {
    const absolute = path.join(dir, folder);
    try {
      if (statSync(absolute).isDirectory()) {
        walk(absolute);
      }
    } catch {
      // Optional folder.
    }
  }
  return out;
}
