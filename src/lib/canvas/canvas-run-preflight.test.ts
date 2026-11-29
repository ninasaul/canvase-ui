import assert from "node:assert/strict";
import { test } from "node:test";

import { preflightCanvasRun } from "./canvas-run-preflight";
import type { CanvasGraph, CanvasGraphNode } from "./canvas-graph";

function node(
  id: string,
  type: CanvasGraphNode["type"],
  data: CanvasGraphNode["data"],
  position = { x: 0, y: 0 },
): CanvasGraphNode {
  return {
    id,
    type,
    position,
    width: 200,
    height: 200,
    data,
  } as CanvasGraphNode;
}

function graph(nodes: CanvasGraphNode[], edges: CanvasGraph["edges"] = []): CanvasGraph {
  return { schemaVersion: 1, viewport: { x: 0, y: 0, zoom: 1 }, nodes, edges };
}

test("reports executable targets and excludes non-executable nodes", () => {
  const report = preflightCanvasRun({
    graph: graph([
      node("text-1", "text", { label: "Prompt", text: "hi", prompt: "hi", model: "m" }),
      node("img-1", "image", { label: "Shot", prompt: "a cat", model: "img-model" }),
      node("audio-1", "audio", { label: "Music" }),
    ]),
    mode: "all",
  });
  assert.equal(report.canRun, true);
  assert.deepEqual(
    report.targets.map((target) => target.id),
    ["text-1", "img-1"],
  );
  assert.equal(report.targets[1]?.label, "Shot");
  assert.equal(report.targets[1]?.model, "img-model");
});

test("blocks when the mode has nothing runnable", () => {
  const report = preflightCanvasRun({
    graph: graph([node("audio-1", "audio", { label: "Music" })]),
    mode: "all",
  });
  assert.equal(report.canRun, false);
  assert.equal(report.targets.length, 0);
  assert.equal(report.blockers[0]?.code, "no-targets");
});

test("warns about missing model, missing prompt and overwrite", () => {
  const report = preflightCanvasRun({
    graph: graph([
      node("img-1", "image", {
        label: "No setup",
        url: "https://example.com/a.png",
        status: "succeeded",
      }),
    ]),
    mode: "node",
    nodeIds: ["img-1"],
  });
  assert.equal(report.canRun, true);
  assert.deepEqual(
    report.warnings.map((warning) => warning.code).sort(),
    ["no-model", "no-prompt", "overwrite"],
  );
  assert.equal(report.targets[0]?.overwrite, true);
});

test("reports unknown explicit targets instead of silently dropping them", () => {
  const report = preflightCanvasRun({
    graph: graph([node("img-1", "image", { prompt: "x", model: "m" })]),
    mode: "node",
    nodeIds: ["missing"],
  });
  assert.equal(report.canRun, false);
  assert.ok(report.blockers.some((blocker) => blocker.code === "unknown-node"));
});
