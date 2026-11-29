import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CanvasGraphValidationError,
  createEmptyCanvasGraph,
  parseCanvasGraph,
} from "./canvas-graph";

function graphWithText(text: string) {
  const graph = createEmptyCanvasGraph();
  graph.nodes.push({
    id: "text-1",
    type: "text",
    position: { x: 0, y: 0 },
    data: { text },
  });
  return graph;
}

test("the canvas has no serialized data cap", () => {
  const graph = graphWithText("x".repeat(600 * 1024));
  assert.equal(parseCanvasGraph(graph).nodes.length, 1);
});

test("the canvas has no node or edge count cap", () => {
  const graph = createEmptyCanvasGraph();
  for (let index = 0; index < 450; index += 1) {
    graph.nodes.push({
      id: `n${index}`,
      type: "text",
      position: { x: index * 10, y: 0 },
      data: { text: "x" },
    });
    if (index > 0) {
      graph.edges.push({
        id: `e${index}`,
        source: `n${index - 1}`,
        target: `n${index}`,
        data: { role: "context" },
      });
    }
  }
  const parsed = parseCanvasGraph(graph);
  assert.equal(parsed.nodes.length, 450);
  assert.equal(parsed.edges.length, 449);
});

test("structure validation still rejects an invalid graph", () => {
  assert.throws(
    () => parseCanvasGraph({ schemaVersion: 1, nodes: [] }),
    (error: unknown) => error instanceof CanvasGraphValidationError,
  );
});
