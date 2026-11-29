#!/usr/bin/env node
/**
 * Skill routing evaluation for the canvas agent.
 *
 * The agent sees only each skill's `name` + `description` and must decide
 * whether a request belongs to a skill. This script asks an OpenAI-compatible
 * chat model the same question against a fixed fixture set, so description
 * changes can be compared instead of felt.
 *
 * This is a proxy for the real agent prompt, not a transcript of it. Run it
 * after changing a skill description and record the result; do not tune the
 * fixtures to make one model pass.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SKILLS_DIR = path.join(ROOT, "skills");
const CASES_FILE = path.join(ROOT, "evaluations/skills-routing/cases.json");
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---/;

function parseSkill(file, dir) {
  const raw = readFileSync(file, "utf8");
  const match = FRONTMATTER_RE.exec(raw);
  if (!match) {
    throw new Error(`${dir}/SKILL.md has no frontmatter`);
  }
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = /^([A-Za-z0-9_-]+)\s*:\s*(.+)$/.exec(line);
    if (entry) {
      meta[entry[1]] = entry[2].trim();
    }
  }
  if (!meta.name || !meta.description) {
    throw new Error(`${dir}/SKILL.md needs name and description`);
  }
  return { id: meta.name, description: meta.description };
}

function loadSkills() {
  return readdirSync(SKILLS_DIR)
    .filter((entry) => statSync(path.join(SKILLS_DIR, entry)).isDirectory())
    .map((entry) => parseSkill(path.join(SKILLS_DIR, entry, "SKILL.md"), entry))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function loadCases() {
  return JSON.parse(readFileSync(CASES_FILE, "utf8"));
}

function validate(cases, skills) {
  const ids = new Set(skills.map((skill) => skill.id));
  const prompts = new Set();
  const coverage = new Map(skills.map((skill) => [skill.id, 0]));
  let none = 0;
  for (const item of cases) {
    if (prompts.has(item.prompt)) {
      throw new Error(`duplicate prompt: ${item.id}`);
    }
    prompts.add(item.prompt);
    const accepted = [item.expected, ...(item.accept ?? [])];
    for (const target of accepted) {
      if (target !== null && !ids.has(target)) {
        throw new Error(`${item.id}: unknown skill ${target}`);
      }
    }
    if (item.expected === null) {
      none += 1;
    } else {
      coverage.set(item.expected, (coverage.get(item.expected) ?? 0) + 1);
    }
  }
  for (const [id, count] of coverage) {
    if (count < 2) {
      throw new Error(`${id}: needs at least two expected cases`);
    }
  }
  if (none < 2) {
    throw new Error("add at least two no-skill cases");
  }
  return { coverage, none };
}

function buildSystemPrompt(skills) {
  return [
    "You are routing a request inside the Canvase canvas agent.",
    "The agent loads a reusable skill only when the request matches its workflow.",
    "Available skills:",
    ...skills.map((skill) => `- ${skill.id}: ${skill.description}`),
    "",
    "Choose at most one skill. If the request is a simple read/edit or a question",
    "that needs no reusable workflow, choose none.",
    'Return ONLY JSON: {"skill": "<id>" | null, "reason": "one short sentence"}',
  ].join("\n");
}

function extractJson(content) {
  const fenced = content.replace(/```(?:json)?/gi, "").trim();
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error(`model did not return JSON: ${content.slice(0, 200)}`);
  }
  return JSON.parse(fenced.slice(start, end + 1));
}

async function classify(caseItem, systemPrompt, config) {
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      max_tokens: 120,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: caseItem.prompt },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`HTTP ${response.status}: ${body.slice(0, 300)}`);
  }
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("chat response has no content");
  }
  const parsed = extractJson(content);
  const skill = parsed.skill ?? null;
  if (skill !== null && typeof skill !== "string") {
    throw new Error("model returned a non-string skill");
  }
  return { skill, reason: typeof parsed.reason === "string" ? parsed.reason : "" };
}

function parseArgs(argv) {
  const args = { dryRun: false, concurrency: 3, out: null };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--") {
      continue;
    }
    if (flag === "--dry-run") {
      args.dryRun = true;
    } else if (flag === "--concurrency") {
      args.concurrency = Math.max(1, Number(argv[++index]) || 3);
    } else if (flag === "--out") {
      args.out = argv[++index] ?? null;
    } else {
      throw new Error(`unknown flag: ${flag}`);
    }
  }
  return args;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const skills = loadSkills();
  const { cases } = loadCases();
  const { coverage, none } = validate(cases, skills);

  if (args.dryRun) {
    console.log(`skills: ${skills.length}`);
    for (const skill of skills) {
      console.log(`- ${skill.id}: ${coverage.get(skill.id) ?? 0} expected cases`);
    }
    console.log(`- no skill: ${none} expected cases`);
    console.log(`cases: ${cases.length} (dry run, no model call)`);
    return;
  }

  const baseUrl = (process.env.ROUTING_EVAL_BASE_URL ?? "").replace(/\/+$/, "");
  const apiKey = process.env.ROUTING_EVAL_API_KEY ?? "";
  const model = process.env.ROUTING_EVAL_MODEL ?? "";
  if (!baseUrl || !apiKey || !model) {
    console.error(
      "Set ROUTING_EVAL_BASE_URL, ROUTING_EVAL_API_KEY and ROUTING_EVAL_MODEL, or use --dry-run.",
    );
    process.exit(2);
  }
  const config = { baseUrl, apiKey, model };
  const systemPrompt = buildSystemPrompt(skills);
  const results = new Array(cases.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(args.concurrency, cases.length) }, async () => {
    while (cursor < cases.length) {
      const index = cursor;
      cursor += 1;
      const caseItem = cases[index];
      try {
        const answer = await classify(caseItem, systemPrompt, config);
        const accepted = [caseItem.expected, ...(caseItem.accept ?? [])];
        results[index] = {
          id: caseItem.id,
          prompt: caseItem.prompt,
          expected: caseItem.expected,
          accepted,
          actual: answer.skill,
          ok: accepted.includes(answer.skill),
          reason: answer.reason,
        };
      } catch (error) {
        results[index] = {
          id: caseItem.id,
          prompt: caseItem.prompt,
          expected: caseItem.expected,
          accepted: [caseItem.expected, ...(caseItem.accept ?? [])],
          actual: null,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    }
  });
  await Promise.all(workers);

  const passed = results.filter((result) => result.ok).length;
  const accuracy = results.length === 0 ? 0 : passed / results.length;
  const perSkill = new Map();
  for (const result of results) {
    const key = result.expected ?? "(none)";
    const row = perSkill.get(key) ?? { total: 0, passed: 0 };
    row.total += 1;
    row.passed += result.ok ? 1 : 0;
    perSkill.set(key, row);
  }

  for (const result of results) {
    console.log(
      `${result.ok ? "PASS" : "FAIL"} ${result.id}: expected ${result.expected ?? "(none)"} got ${result.actual ?? "(none)"}`,
    );
    if (!result.ok && result.reason) {
      console.log(`  reason: ${result.reason}`);
    }
    if (result.error) {
      console.log(`  error: ${result.error}`);
    }
  }
  console.log("");
  for (const [skill, row] of [...perSkill].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${skill}: ${row.passed}/${row.total}`);
  }
  console.log(`accuracy: ${passed}/${results.length} (${(accuracy * 100).toFixed(1)}%)`);

  if (args.out) {
    writeFileSync(
      args.out,
      `${JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          model,
          baseUrlHost: new URL(baseUrl).host,
          skills: skills.map((skill) => skill.id),
          accuracy,
          perSkill: Object.fromEntries(perSkill),
          results,
        },
        null,
        2,
      )}\n`,
    );
    console.log(`wrote ${args.out}`);
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
